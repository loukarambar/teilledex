// Scène de combat : PRÉSENTATION uniquement.
// Toute la vérité (PV, PP, statuts, ordre des actions, capture, expérience) vit dans le store du cœur
// (core/, compilé dans build/core/). Cette scène :
//   1. envoie les commandes du joueur au store (store.actions.battleCommand) ;
//   2. rejoue la chronologie d'événements produite par le moteur (animation + message par événement),
//      puis appelle store.actions.advanceBattle() ;
//   3. affiche les valeurs « présentées » (presented()) : jamais un PV, un statut ou un K.O. en avance
//      sur son animation.
import { DB } from './data.js';
import { input } from './input.js';
import { sfx } from './sfx.js';
import { W, H, C, glass, text, dialogBox, menu, hpBar, bar, chip, moveIndex, vignette, GOLD, CREAM } from './ui.js';
import { drawIcon } from './icons.js';
import { drawArena, arenaTheme } from './arenas.js';
import { isKO, profileName, xpToNext } from './creature.js';
import { CaptureAnimation } from './basket.js';
import { drawCreatureSprite, liquidColor } from './sprites.js';
import { drawGlassSprite } from './glassfx.js';
import { AttackFx, FaintFx, AmbientFx } from './fx.js';
import { spriteBounds } from './spritecache.js';
import { BagScreen } from './menus.js';
import { WEATHERS, drawWeather, drawWeatherChip } from './weather.js';
import { presented, classifyAttack } from '../build/core/index.js';

/** Modificateur de météo transmis au moteur (le cœur ne connaît pas la table des météos). */
export function weatherModifier(kind) {
  const w = WEATHERS[kind];
  if (!w) return null;
  return { id: kind, damage: { ...(w.battle ?? {}) }, message: kind !== 'clair' ? w.battleMsg ?? null : null };
}

/** Phrases des commandes refusées par le moteur (la règle est dans le cœur, le texte ici). */
const REFUSALS = {
  noPp: 'Plus de PP pour cette attaque !',
  trainerCapture: "On ne capture pas la bouteille d'un dresseur !",
  trainerFlee: 'Impossible de fuir un duel de dresseur !',
  noItem: "Tu n'en as plus !",
  notCaddie: 'Ce n\'est pas un caddie.',
};

// Événements qui passent tout seuls à la fin de leur animation (les autres attendent Entrée).
const AUTO_ADVANCE = new Set(['captureThrow']);

export class BattleScene {
  /**
   * Le combat a déjà été ouvert dans le store (store.actions.startBattle).
   * onEnd(outcome) : appelé une fois le résultat reporté dans la sauvegarde.
   */
  constructor(game, onEnd, opts = {}) {
    this.game = game;
    this.store = game.store;
    this.onEnd = onEnd;
    this.weather = WEATHERS[opts.weather] ? opts.weather : null; // décor météo (le calcul est dans le cœur)
    this.menuMode = 'action';  // sous-menu ouvert pendant choosingAction : action | moves | switch
    this.index = 0;
    this.notice = null;        // message local (commande refusée), fermé par Entrée
    this.playing = null;       // { timeline, cursor } de l'événement en cours d'animation
    this.gone = new Set();     // 'player:2', 'foe:0'… : bouteilles dont l'animation de K.O. est finie
    this.ambient = new AmbientFx();
    this.finished = false;
    this.introT = 0;           // entrée en scène : les deux bouteilles glissent à leur place
    this.pops = [];            // chiffres de dégâts et annonces qui s'envolent
    this.levelGlow = 0;
    this.capture = null;       // résultat de la capture en cours d'animation (pour le bruitage)
    const v = this.view;
    this.shown = { player: v.player.hp, foe: v.foe.hp }; // PV des barres (animées vers la valeur présentée)
  }

  get battle() { return this.store.getState().battle; }
  get view() { return presented(this.battle); }
  get busy() { return !!(this.fx || this.anim || this.faintFx); }

  /** Efficacité prévue d'une attaque (profils et météo), affichée au choix de l'attaque. */
  /** Attaque conseillée : la plus forte en moyenne (puissance × précision × météo) parmi celles qui ont des PP. */
  bestMove() {
    const core = this.battle?.core;
    const me = core?.playerTeam[core.activeIndex];
    if (!me) return 0;
    let best = 0, bestScore = -1;
    me.moves.forEach((m, i) => {
      if (m.pp <= 0) return;
      const a = DB.attacks[m.id];
      const sky = WEATHERS[this.weather]?.battle?.[classifyAttack(a)] ?? 1;
      // Une attaque qui fait passer le tour suivant vaut moitié moins sur la durée
      const recharge = /passer son tour|recharge/i.test(a.effect ?? '') ? 0.5 : 1;
      const s = a.category === 'strike' ? (a.power ?? 0) * (a.accuracy ?? 1) * sky * recharge : 12;
      if (s > bestScore) { bestScore = s; best = i; }
    });
    return best;
  }

  /** Bouteille sauvage affaiblie et paniers dans le sac : c'est le moment de capturer. */
  captureHint() {
    const core = this.battle?.core;
    if (!core || core.kind !== 'wild') return false;
    const foe = core.foes[core.foeIndex];
    const items = this.store.getState().save.items;
    const hasCart = Object.entries(items).some(([id, n]) => n > 0 && DB.items[id]?.category === 'caddie');
    return !!foe && foe.hp > 0 && foe.hp / foe.maxHp <= 0.4 && hasCart;
  }

  matchupLabel(a, me, foe) {
    if (a.category !== 'strike' || !foe) return '';
    const mult = DB.multipliers[me.profileId]?.[foe.profileId] ?? 1;
    const sky = WEATHERS[this.weather]?.battle?.[classifyAttack(a)] ?? 1;
    const parts = [mult > 1 ? 'super efficace ▲' : mult < 1 ? 'peu efficace ▼' : 'efficacité normale'];
    if (sky !== 1) parts.push(`météo ${sky > 1 ? '▲' : '▼'} ×${sky}`);
    return ` · ${parts.join(' · ')}`;
  }

  // ---------- boucle ----------
  update(dt) {
    const b = this.battle;
    if (!b) return;
    // Avance rapide : maintenir Entrée accélère les animations de la chronologie
    if (b.phase.tag === 'presenting' && input.isHeld('ok')) dt *= 2.5;
    const v = presented(b);
    this.introT += dt;
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < p.life);
    this.levelGlow = Math.max(0, this.levelGlow - dt * 0.9);
    this.ambient.update(dt, this.ambientSources(v));
    if (this.overlay) {
      this.overlay.update(dt);
      if (this.overlay.closed) this.overlay = null;
      return;
    }
    for (const side of ['player', 'foe']) {
      const target = v[side].hp, c = v[side].creature;
      const diff = target - this.shown[side];
      this.shown[side] += Math.sign(diff) * Math.min(Math.abs(diff), c.maxHp * dt * 1.5);
    }
    this.updateAnimations(dt);

    if (this.notice) {
      if (input.wasPressed('ok') || input.wasPressed('back')) { this.notice = null; sfx('back'); }
      return;
    }

    switch (b.phase.tag) {
      case 'presenting': return this.updatePresenting(b.phase, v);
      case 'choosingAction': return this.updateChoosing(v);
      case 'choosingSwitch': return this.updateSwitch(v, true);
      case 'ended': return this.finish();
    }
  }

  updateAnimations(dt) {
    if (this.faintFx) {
      this.faintFx.fx.update(dt);
      if (this.faintFx.fx.done) { this.gone.add(this.faintFx.key); this.faintFx = null; }
    }
    if (this.hurt) { this.hurt.t += dt; if (this.hurt.t > 0.5) this.hurt = null; }
    if (this.fx) { this.fx.update(dt); if (this.fx.done) this.fx = null; }
    if (this.anim) {
      this.anim.update(dt);
      if (this.anim.done) {
        this.anim = null;
        if (this.capture) {
          sfx(this.capture.success ? 'caught' : 'escaped');
          if (this.capture.success) this.pop('Capturée !', CENTER.foe.x, CENTER.foe.y - 10, '#ffd76a', 11, 1.6);
          this.capture = null;
        }
      }
    }
  }

  /** Texte qui s'envole au-dessus d'une bouteille (dégâts, « Super efficace ! », niveau…). */
  pop(str, x, y, color = '#fff', size = 10, life = 1.1) {
    this.pops.push({ str, x: x + (Math.random() - 0.5) * 8, y, color, size, life, t: 0 });
  }

  updatePresenting(phase, v) {
    const ev = phase.timeline[phase.cursor];
    if (!this.playing || this.playing.timeline !== phase.timeline || this.playing.cursor !== phase.cursor) {
      this.playing = { timeline: phase.timeline, cursor: phase.cursor };
      this.startEvent(ev, v);
    }
    if (this.busy) return; // la saisie reprend quand l'animation de l'événement est finie
    if (AUTO_ADVANCE.has(ev.type) || input.wasPressed('ok') || input.wasPressed('back')) {
      this.store.getState().actions.advanceBattle();
      const next = this.battle?.phase;
      if (next && next.tag !== 'presenting') {
        this.menuMode = next.tag === 'choosingSwitch' ? 'switch' : 'action';
        this.index = this.menuMode === 'switch' ? this.firstHealthy() : this.captureHint() ? 1 : 0;
      }
    }
  }

  /** Démarre l'animation d'un événement de la chronologie. */
  startEvent(ev, v) {
    const ui = (side) => (side === 'player' ? 'me' : 'foe');
    switch (ev.type) {
      case 'attack': {
        const attacker = v[ev.side].creature, atk = DB.attacks[ev.attackId];
        const other = ev.side === 'player' ? 'foe' : 'player';
        this.fx = new AttackFx({
          kind: ev.kind, from: CENTER[ui(ev.side)], to: CENTER[ui(other)], color: liquidColor(attacker.speciesId),
          miss: ev.missed, hint: atk?.name.toLowerCase() ?? '', side: ui(ev.side),
        });
        sfx(ev.missed ? 'miss' : 'swing');
        if (ev.missed) this.pop('Raté !', CENTER[ui(other)].x, CENTER[ui(other)].y - 6, '#cfd6e6', 9);
        break;
      }
      case 'damage': {
        this.hurt = { side: ev.side, t: 0 };
        const c = CENTER[ui(ev.side)];
        const e = ev.effectiveness;
        sfx(e === 'super' ? 'superhit' : e === 'weak' ? 'weakhit' : e === 'status' ? 'status' : 'hit');
        if (ev.amount > 0) this.pop(`-${ev.amount}`, c.x + 22, c.y - 4, e === 'super' ? '#ffb347' : e === 'weak' ? '#b9c2d0' : e === 'status' ? '#c79bff' : '#fff', e === 'super' ? 14 : 11);
        if (e === 'super') this.pop('Super efficace !', c.x, c.y - 30, '#ffd76a', 9, 1.4);
        else if (e === 'weak') this.pop('Peu efficace...', c.x, c.y - 30, '#b9c2d0', 8, 1.4);
        break;
      }
      case 'statusInflicted': sfx('status'); this.pop(DB.statuses[ev.statusId]?.name ?? '', CENTER[ui(ev.side)].x, CENTER[ui(ev.side)].y - 24, '#e8897a', 9, 1.4); break;
      case 'statusCured':
      case 'statusEnded': sfx('cure'); break;
      case 'faint': this.startFaint(ev.side, v); sfx('faint'); break;
      case 'levelUp':
        sfx('levelup');
        if (ev.teamIndex === v.player.index) { this.levelGlow = 1; this.pop(`Niveau ${ev.level} !`, CENTER.me.x, CENTER.me.y - 34, '#7fd4ff', 12, 1.8); }
        break;
      case 'captureThrow':
        sfx('throw');
        this.capture = { success: ev.success };
        this.anim = new CaptureAnimation({ from: { x: 70, y: 150 }, to: { x: 230, y: 70 }, shakes: ev.shakes, success: ev.success });
        break;
      case 'sendOut':
        this.gone.delete(`${ev.side}:${ev.index}`);
        this.shown[ev.side] = ev.hp;
        break;
      case 'xp':
        sfx('xp');
        if (ev.teamIndex === v.player.index) this.pop(`+${ev.amount} XP`, CENTER.me.x + 20, CENTER.me.y - 10, '#7fc4ff', 8, 1.3);
        if (ev.teamIndex === v.player.index) this.shown.player = ev.hpAfter;
        break;
      default: break;
    }
  }

  startFaint(side, v) {
    const back = side === 'player';
    const { creature, index } = v[side];
    const [x, baseY] = back ? [80, 166] : [230, 92];
    this.faintFx = {
      side, key: `${side}:${index}`,
      fx: new FaintFx({ x, baseY, h: back ? 78 : 60, color: liquidColor(creature.speciesId), glass: !!DB.cocktails[creature.speciesId], dir: back ? -1 : 1 }),
    };
  }

  firstHealthy() {
    const team = this.battle?.core.playerTeam ?? [];
    return Math.max(0, team.findIndex((c) => !isKO(c)));
  }

  /** Envoie une commande ; un refus du moteur s'affiche en message local, sans consommer le tour. */
  command(cmd, onRefused = null) {
    const r = this.store.getState().actions.battleCommand(cmd);
    if (r.ok) { this.index = 0; return true; }
    const text = REFUSALS[r.error.code];
    if (text) { this.notice = { text }; sfx('deny'); }
    onRefused?.(r.error);
    return false;
  }

  updateChoosing(v) {
    if (this.menuMode === 'moves') {
      const moves = v.player.creature.moves;
      this.index = moveIndex(input, this.index, moves.length);
      if (input.wasPressed('back')) { this.menuMode = 'action'; this.index = 0; sfx('back'); return; }
      if (input.wasPressed('ok')) { sfx('ok'); this.command({ type: 'attack', moveIndex: this.index }); }
      return;
    }
    if (this.menuMode === 'switch') return this.updateSwitch(v, false);
    const opts = ACTIONS;
    // Grille 2 × 2 : haut/bas change de ligne, gauche/droite de colonne
    const prev = this.index;
    if (input.wasPressed('up') || input.wasPressed('down')) this.index ^= 2;
    if (input.wasPressed('left') || input.wasPressed('right')) this.index ^= 1;
    if (this.index !== prev) sfx('move');
    if (!input.wasPressed('ok')) return;
    const a = opts[this.index];
    this.index = 0;
    sfx('ok');
    if (a === 'Attaquer') { this.menuMode = 'moves'; this.index = this.bestMove(); }
    else if (a === 'Équipe') this.menuMode = 'switch';
    else if (a === 'Fuir') this.command({ type: 'flee' });
    else this.openBag();
  }

  updateSwitch(v, forced) {
    const team = this.battle.core.playerTeam;
    this.index = moveIndex(input, this.index, team.length);
    if (!forced && input.wasPressed('back')) { this.menuMode = 'action'; this.index = 0; sfx('back'); return; }
    if (!input.wasPressed('ok')) return;
    sfx('ok');
    if (this.index === v.player.index && !forced) { this.menuMode = 'action'; this.index = 0; return; }
    this.command({ type: 'switch', teamIndex: this.index }); // K.O. ou déjà active : refus silencieux
  }

  /** Sac en lecture seule sur la vérité du combat ; ses choix deviennent des commandes. */
  openBag() {
    const st = this.store.getState();
    const core = st.battle.core;
    const view = { ...st.save, team: core.playerTeam, items: core.items };
    this.overlay = new BagScreen(view, {
      mode: 'battle',
      onThrow: (itemId) => this.command({ type: 'throw', itemId }),
      onCure: (itemId, teamIndex) => this.command({ type: 'cure', itemId, teamIndex }),
    });
  }

  finish() {
    if (this.finished) return;
    this.finished = true;
    const r = this.store.getState().actions.finishBattle();
    if (r.ok) {
      if (r.value === 'won') sfx('win'); else if (r.value === 'lost') sfx('lose');
      this.onEnd(r.value);
    }
  }

  /** Bouteilles visibles et immobiles qui émettent des particules d'ambiance. */
  ambientSources(v) {
    if (this.busy) return [];
    const out = [];
    const add = (side, x, base, h) => {
      const { creature: c, index, hp } = v[side];
      if (this.gone.has(`${side}:${index}`) || hp <= 0) return;
      const b = spriteBounds(c.speciesId);
      out.push({ key: `${side}:${index}`, profileId: c.profileId, color: liquidColor(c.speciesId), x, base, top: base + b.y * h + 4, h });
    };
    if (!v.foeCaptured) add('foe', 230, 92, 60);
    add('player', 80, 166, 78);
    return out;
  }

  // ---------- rendu ----------
  draw(ctx, t) {
    const b = this.battle;
    if (!b) return;
    const v = presented(b);
    // Tremblement d'écran (attaque ou chute d'une bouteille) : appliqué à la scène, pas à l'interface
    const sh = this.fx?.shakeOffset() ?? this.faintFx?.fx.shakeOffset() ?? { x: 0, y: 0 };
    const three = this.game.view3d && this.game.three?.loaded ? this.game.three : null;
    const sides3d = {};
    ctx.save();
    ctx.translate(sh.x, sh.y);
    if (!three) drawArena(ctx, arenaTheme(this.store.getState().save.mapId), t);

    // Mouvements liés à l'attaque en cours + clignotement quand une bouteille encaisse
    const motion = { player: {}, foe: {} };
    if (this.fx) {
      const side = this.fx.attackerSide === 'me' ? 'player' : 'foe';
      motion[side] = this.fx.attackerMotion();
      motion[side === 'player' ? 'foe' : 'player'] = this.fx.defenderMotion();
    }
    if (this.hurt) motion[this.hurt.side].alpha = Math.floor(this.hurt.t * 16) % 2 ? 0.25 : 1;

    const ik = Math.min(1, this.introT / 0.55);
    const intro = 1 - (1 - ik) ** 3;
    const drawSide = (side, x, baseY, back, extra = {}) => {
      const { creature, index } = v[side];
      const key = `${side}:${index}`;
      if (this.gone.has(key)) return;
      const f = this.faintFx;
      if (f && f.key === key) {
        if (three) { f.fx.drawUnder(ctx); sides3d[side] = { creature, faint: f.fx.pose(), dir: back ? -1 : 1 }; return; }
        return drawFainting(ctx, f.fx, creature, t, back);
      }
      const m = { ...extra, ...motion[side] };
      // Entrée en scène : chacune glisse depuis son bord
      const slide = (1 - intro) * (back ? -150 : 150);
      if (slide) m.dx = (m.dx ?? 0) + slide;
      if (creature.millesime) m.glow = Math.max(m.glow ?? 0, 1.2 + Math.sin(t / 260) * 0.5);
      if (back && this.levelGlow > 0) { m.glow = Math.max(m.glow ?? 0, this.levelGlow * 3); m.flash = Math.max(m.flash ?? 0, this.levelGlow * 0.35); }
      if (three) { sides3d[side] = { creature, vis: m }; return; }
      // Traînée fantôme des déplacements rapides
      for (const tr of m.trail ?? []) drawBottle(ctx, x, baseY, creature, t, back, { ...extra, ...tr, alpha: tr.alpha, ghost: true }, side);
      drawBottle(ctx, x, baseY, creature, t, back, m, side);
    };
    if (!v.foeCaptured) {
      const vis = this.anim ? this.anim.enemyVisual() : {};
      if (vis) drawSide('foe', 230, 92, false, vis);
    }
    this.anim?.draw(ctx);
    drawSide('player', 80, 166, true);
    if (three) {
      three.renderBattle(arenaTheme(this.store.getState().save.mapId), sides3d, sh, t);
      this.game.rendered3d = true;
      if (this.faintFx) this.faintFx.fx.drawParticles(ctx);
    }
    this.ambient.draw(ctx);
    this.fx?.draw(ctx);
    this.fx?.drawFlash(ctx, W, H);
    ctx.restore();
    if (this.weather) drawWeather(ctx, this.weather, t, 1);

    vignette(ctx, 0.32);
    // Annonces qui s'envolent (dégâts, efficacité, niveau)
    for (const p of this.pops) {
      const k = p.t / p.life;
      const scale = 1 + Math.max(0, 0.18 - p.t) * 4;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
      ctx.font = `800 ${p.size * scale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const y = p.y - 16 * (1 - (1 - k) ** 2);
      ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(20,12,14,.85)'; ctx.lineJoin = 'round';
      ctx.strokeText(p.str, p.x, y);
      ctx.fillStyle = p.color; ctx.fillText(p.str, p.x, y);
      ctx.restore();
    }
    if (intro < 1) { ctx.save(); ctx.globalAlpha = intro; }
    this.infoPanel(ctx, 8, 10, v.foe, this.shown.foe);
    this.infoPanel(ctx, W - 148, 128, v.player, this.shown.player, true);
    if (intro < 1) ctx.restore();
    if (this.weather) drawWeatherChip(ctx, this.weather);

    const bottom = H - 52;
    const me = v.player.creature;
    if (this.notice) dialogBox(ctx, this.notice.text);
    else if (b.phase.tag === 'presenting') dialogBox(ctx, v.current?.text ?? '');
    else if (b.phase.tag === 'choosingSwitch' || (b.phase.tag === 'choosingAction' && this.menuMode === 'switch')) {
      const team = b.core.playerTeam;
      menu(ctx, 4, 4, 220, team.map((c) => `${c.name} ${c.hp}/${c.maxHp}${isKO(c) ? ' K.O.' : ''}`), this.index);
      dialogBox(ctx, 'Quelle bouteille envoyer ?', { instant: true });
    } else if (b.phase.tag === 'choosingAction' && this.menuMode === 'moves') {
      const rec = this.bestMove();
      const opts = me.moves.map((m, i) => `${i === rec ? '★ ' : ''}${DB.attacks[m.id].name} ${m.pp}/${m.maxPp}`);
      menu(ctx, 6, H - 62 - (opts.length * 13 + 8), 150, opts, this.index);
      const a = DB.attacks[me.moves[this.index].id];
      dialogBox(ctx, `${a.category === 'strike' ? `Puissance ${a.power}` : 'Statut'} · Préc. ${a.accuracy != null ? Math.round(a.accuracy * 100) + '%' : '—'}${this.matchupLabel(a, me, v.foe.creature)}\n${a.effect ?? ''}`, { instant: true });
    } else if (b.phase.tag === 'choosingAction') {
      dialogBox(ctx, this.captureHint() ? `Que doit faire ${me.name} ?\nIl est affaibli : lance un panier (Sac) pour le capturer !` : `Que doit faire ${me.name} ?\n★ = attaque conseillée`, { instant: true, width: 140 });
      this.actionGrid(ctx);
    }
    this.overlay?.draw(ctx, t);
    if (this.introT < 0.35) {
      ctx.fillStyle = `rgba(12,8,9,${1 - this.introT / 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /** Grille d'actions 2 × 2 dans la boîte de combat (maquette Figma « 03 · Combat »). */
  actionGrid(ctx) {
    ACTIONS.forEach((label, i) => {
      const x = 172 + (i % 2) * 70, y = H - 50 + Math.floor(i / 2) * 20;
      const sel = i === this.index;
      ctx.fillStyle = sel ? C.gold : C.raised;
      ctx.beginPath(); ctx.roundRect(x, y, 66, 17, 3); ctx.fill();
      if (!sel) { ctx.strokeStyle = C.line; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.roundRect(x + 0.3, y + 0.3, 65.4, 16.4, 3); ctx.stroke(); }
      drawIcon(ctx, ACTION_ICONS[label], x + 6, y + 4.2, 8.5, sel ? C.base : C.muted);
      text(ctx, label, x + 18, y + 4.6, sel ? C.base : C.text, 7, sel ? 700 : 500);
    });
  }

  /** p : côté présenté { creature, status, level } ; shownHp : PV de la barre animée. */
  infoPanel(ctx, x, y, p, shownHp, mine = false) {
    const c = p.creature;
    const w = 140;
    glass(ctx, x, y, w, mine ? 38 : 28, 5);
    // Niveau à droite, nom à gauche (la police rétrécit si le nom est trop long)
    const lv = `N.${p.level}`;
    ctx.font = '700 6.5px Inter, system-ui, sans-serif';
    const lw = ctx.measureText(lv).width;
    text(ctx, lv, x + w - 8 - lw, y + 6, C.gold, 6.5, 700);
    const name = c.millesime ? `★ ${c.name}` : c.name;
    let size = 8.5;
    do { ctx.font = `600 ${size}px Inter, system-ui, sans-serif`; } while (ctx.measureText(name).width > w - lw - 22 && (size -= 0.5) > 5.5);
    text(ctx, name, x + 8, y + 5 + (8.5 - size) / 2, c.millesime ? '#ffd76a' : C.text, size, 600);
    // Profil, puis statut éventuel
    const pw = chip(ctx, profileName(c.profileId), x + 8, y + 16.5, PROFILE_COLORS[c.profileId] ?? '#888');
    // Statut : puce accrochée au bord du panneau (au-dessus pour toi, en dessous pour l'adversaire)
    if (p.status) chip(ctx, DB.statuses[p.status].name, x + 8, mine ? y - 11 : y + 31, C.danger);
    const hx = Math.max(x + 62, x + 8 + pw + 14);
    hpBar(ctx, hx + 10, y + 18.5, x + w - 8 - hx - 10, shownHp, c.maxHp);
    if (mine) {
      const hpTxt = `${Math.ceil(shownHp)} / ${c.maxHp}`;
      ctx.font = '600 6px Inter, system-ui, sans-serif';
      text(ctx, hpTxt, x + w - 8 - ctx.measureText(hpTxt).width, y + 25, C.text2, 6, 600);
      const k = p.level >= 50 ? 1 : Math.min(1, (c.xp ?? 0) / xpToNext(p.level));
      text(ctx, 'XP', x + 8, y + 30, C.xp, 4.5, 700);
      bar(ctx, x + 18, y + 31, 70, k, C.xp, 2);
    }
  }
}

const ACTIONS = ['Attaquer', 'Sac', 'Équipe', 'Fuir'];

const PROFILE_COLORS = {
  bulles_soif: '#b8892a', sec_frappe: '#3f6e95', sucre_anis: '#9a8526',
  fut_tourbe: '#7a4422', terroir_raisin: '#7a2236',
};

// Centres des deux bouteilles à l'écran (cibles des effets d'attaque).
const CENTER = { me: { x: 80, y: 128 }, foe: { x: 230, y: 62 } };

const ACTION_ICONS = { Attaquer: 'swords', Sac: 'backpack', 'Équipe': 'users', Fuir: 'footprints' };

/** Décor de combat : fond en dégradé (comptoir de bar) et deux socles. */
/** Dessine la créature (bouteille ou cocktail) avec les effets de l'animation de capture. */
function drawBottle(ctx, cx, baseY, c, t, back, vis = {}, side = back ? 'player' : 'foe') {
  const v = { scale: 1, alpha: 1, flash: 0, dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, glow: 0, ...vis };
  if (v.scale <= 0.01 || v.alpha <= 0) return;
  const h = back ? 78 : 60;
  const bob = Math.sin(t / 350) * 1.2;
  const pivotY = baseY - h / 2;
  ctx.save();
  ctx.globalAlpha = v.alpha;
  ctx.translate(cx + v.dx, pivotY + v.dy);
  ctx.rotate(v.rot);
  ctx.scale(v.scale * v.sx, v.scale * v.sy);
  ctx.translate(-cx, -pivotY);
  const filters = [];
  if (v.flash > 0) filters.push(`brightness(${1 + v.flash * 3})`); // lueur (impact, absorption)
  if (v.glow > 0) filters.push(`drop-shadow(0 0 ${4 * v.glow}px #ffd27a)`);
  if (v.tint === 'ice') filters.push('hue-rotate(160deg) saturate(.6) brightness(1.15)');
  if (v.tint === 'poison') filters.push('hue-rotate(240deg) saturate(1.3)');
  if (v.tint === 'burn') filters.push('sepia(.5) saturate(1.6) brightness(1.05)');
  if (v.tint === 'gloom') filters.push('brightness(.7) saturate(.6)');
  if (filters.length) ctx.filter = filters.join(' ');
  // Filtre verre/liquide (WebGL) sur la bouteille principale ; les traînées fantômes restent en sprite simple
  const glassOk = !v.ghost && drawGlassSprite(ctx, c.speciesId, cx, baseY + bob, h, {
    time: t / 1000,
    slosh: sloshOf(side, v, t),
    fizz: c.profileId === 'bulles_soif' ? 1 : 0,
    frost: v.frost ?? 0,
    liquid: liquidColor(c.speciesId),
  });
  if (!glassOk) drawCreatureSprite(ctx, c.speciesId, cx, baseY + bob, h);
  ctx.filter = 'none';
  if (v.frost > 0 && !glassOk) { // givre qui recouvre la bouteille
    ctx.globalAlpha = v.alpha * v.frost * 0.55;
    const g = ctx.createLinearGradient(cx - h * 0.3, baseY - h, cx + h * 0.3, baseY);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#bfe6ff');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(cx - h * 0.22, baseY - h * 1.05, h * 0.44, h, h * 0.08); ctx.fill();
  }
  ctx.restore();
}

// Agitation du liquide : énergie alimentée par les mouvements de la bouteille, qui retombe doucement.
// Clé par côté : les créatures sont des objets immuables, recréés à chaque tour.
const slosh = new Map();
function sloshOf(side, v, t) {
  let s = slosh.get(side);
  if (!s) { s = { dx: v.dx, dy: v.dy, rot: v.rot, t, e: 0 }; slosh.set(side, s); }
  const dt = Math.min(0.1, Math.max(0, (t - s.t) / 1000));
  const kick = Math.abs(v.dx - s.dx) * 0.05 + Math.abs(v.dy - s.dy) * 0.04 + Math.abs(v.rot - s.rot) * 1.6 + (v.flash > 0.3 ? 0.04 : 0);
  s.e = Math.min(1, s.e * Math.exp(-dt * 1.8) + kick);
  Object.assign(s, { dx: v.dx, dy: v.dy, rot: v.rot, t });
  return s.e;
}

/** Bouteille en train de tomber K.O. : flaque, sprite qui bascule autour du coin de sa base, fêlures, éclats. */
function drawFainting(ctx, f, c, t, back) {
  const pose = f.pose();
  f.drawUnder(ctx);
  ctx.save();
  ctx.globalAlpha = pose.alpha;
  // Pivot : coin inférieur côté chute
  const px = f.x + f.dir * f.h * 0.14, py = f.baseY;
  ctx.translate(px, py); ctx.rotate(pose.rot); ctx.translate(-px, -py);
  const filters = [];
  if (pose.flash > 0) filters.push(`brightness(${1 + pose.flash * 2.5})`);
  if (pose.grey > 0) filters.push(`grayscale(${pose.grey}) brightness(${1 - pose.grey * 0.25})`);
  if (filters.length) ctx.filter = filters.join(' ');
  drawCreatureSprite(ctx, c.speciesId, f.x, f.baseY, f.h);
  ctx.filter = 'none';
  f.drawCracks(ctx, pose.crack);
  ctx.restore();
  f.drawParticles(ctx);
}
