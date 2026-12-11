// Faune visible : les bouteilles sauvages vivent sur la carte (dorment, chassent, jouent entre elles),
// le compagnon suit le joueur et les cachettes (fûts, comptoirs…) abritent des bouteilles vieillies.
import { DB, species } from './data.js';
import { TILE, tileAt } from './maps.js';
import { drawCreatureSprite, liquidColor } from './sprites.js';
import { WEATHERS } from './weather.js';
import { sfx } from './sfx.js';
import { millesimeChance } from './goals.js';
import { eventMod } from './events.js';

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIR_LIST = Object.entries(DIRS);
const EXTRA_WEIGHT = 0.3;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.random() * (b - a);

/** Tirage pondéré d'une espèce : rareté, bouteilles bonus plus rares, et météo du moment. */
export function pickSpecies(def, weatherKind = null) {
  const w = WEATHERS[weatherKind];
  const base = def.zone ? DB.zones[def.zone].bottleIds : def.base;
  const weight = (id) => DB.rarities[species(id).rarityId].baseCaptureRate * (w?.spawn?.[species(id).profileId] ?? 1);
  const extras = [...(def.extras ?? []), ...(w?.extras ?? [])].filter((id, i, a) => !base.includes(id) && a.indexOf(id) === i && species(id));
  const pool = [
    ...base.map((id) => ({ id, w: weight(id) })),
    ...extras.map((id) => ({ id, w: weight(id) * EXTRA_WEIGHT })),
  ];
  let r = Math.random() * pool.reduce((s, p) => s + p.w, 0);
  return (pool.find((p) => (r -= p.w) <= 0) ?? pool[0]).id;
}

// =====================================================================
// Bouteilles sauvages
// =====================================================================
let nextId = 1;

export class Wildlife {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.respawn = 3;
    const map = scene.map;
    // Habitats : cases de chaque type de terrain à rencontres
    this.habitats = {};
    map.rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (!map.encounters?.[c]) return;
      (this.habitats[c] ??= { cells: [], set: new Set() }).cells.push([x, y]);
      this.habitats[c].set.add(`${x},${y}`);
    }));
    for (const h of Object.values(this.habitats)) for (let i = 0; i < this.target(h); i++) this.spawn(h, true);
  }

  /** Population visée pour un habitat (plus de monde sous la pluie). */
  target(h) {
    const active = WEATHERS[this.scene.weather?.kind]?.active ?? 1;
    const crowd = eventMod('crowd');
    return Math.max(1, Math.min(5 * crowd, Math.round((h.cells.length / 16) * active * crowd)));
  }

  habitatOf(c) { return Object.entries(this.habitats).find(([, h]) => h === c)?.[0]; }

  spawn(h, initial = false, forced = null) {
    const char = this.habitatOf(h);
    const pl = this.scene.player;
    const free = h.cells.filter(([x, y]) => !this.at(x, y) && !this.scene.npcAt(x, y)
      && Math.hypot(x - pl.x, y - pl.y) > (initial ? 4 : 6));
    if (!free.length) return;
    const [x, y] = pick(free);
    const def = this.scene.map.encounters[char];
    const speciesId = forced?.speciesId ?? pickSpecies(def, this.scene.weather?.kind);
    const sp = species(speciesId);
    const boldProfile = ['sec_frappe', 'fut_tourbe'].includes(sp.profileId);
    this.list.push({
      uid: nextId++, speciesId, def, habitat: h, x, y, px: x, py: y, dir: pick(['down', 'left', 'right']),
      moving: false, speed: 2.5, state: 'idle', timer: rand(0.5, 3), steps: 0,
      bold: Math.random() < (boldProfile ? 0.6 : 0.25),
      appear: initial ? 1 : 0, emote: null, phase: Math.random() * 10,
      aged: this.scene.map.aged ? 8 + Math.floor(Math.random() * 30) : 0,
      // Millésimée : variante rare et dorée (plus probable la nuit et pendant une série sur l'espèce)
      millesime: forced ? !!forced.millesime : Math.random() < millesimeChance(this.scene.game.state, speciesId, this.scene.isNight?.()),
      eventRare: !!forced,
    });
    if (!initial) this.list.at(-1).emote = { kind: 'spark', t: 0, life: 1 };
  }

  /** Une millésimée entre dans le champ : tintement et message, une seule fois par bouteille. */
  announceRare() {
    const sc = this.scene, pl = sc.player;
    if (sc.busy()) return;
    for (const w of this.list) {
      if (!w.millesime || w.announced || Math.abs(w.x - pl.x) > 9 || Math.abs(w.y - pl.y) > 7) continue;
      w.announced = true;
      w.emote = { kind: 'spark', t: 0, life: 1.4 };
      sfx('rare');
      sc.toast(`Un ${species(w.speciesId).name} millésimé scintille tout près ! Ne le laisse pas filer.`, { title: 'Bouteille millésimée', gold: true });
    }
  }

  at(x, y) { return this.list.find((w) => (w.x === x && w.y === y)); }

  remove(w) { this.list = this.list.filter((o) => o !== w); }

  canEnter(w, x, y) {
    const sc = this.scene;
    if (!w.habitat.set.has(`${x},${y}`)) return false;
    if (this.at(x, y) || sc.npcAt(x, y) || sc.pickupAt(x, y)?.visible) return false;
    if (sc.player.x === x && sc.player.y === y) return false;
    const c = sc.companion;
    if (c?.visible && c.x === x && c.y === y) return false;
    return true;
  }

  stepTo(w, dir) {
    const [dx, dy] = DIRS[dir];
    w.dir = dir;
    if (!this.canEnter(w, w.x + dx, w.y + dy)) return false;
    w.x += dx; w.y += dy; w.moving = true;
    return true;
  }

  /** Pas qui rapproche (sign = 1) ou éloigne (sign = -1) d'une cible. */
  stepToward(w, target, sign = 1) {
    const opts = DIR_LIST.map(([d, [dx, dy]]) => ({ d, score: Math.hypot(w.x + dx - target.x, w.y + dy - target.y) * sign + Math.random() * 0.3 }))
      .sort((a, b) => a.score - b.score);
    for (const o of opts) {
      // Ne recule pas quand on cherche à s'approcher (et inversement)
      if (sign === 1 && o.score >= dist(w, target) + 0.3) break;
      if (sign === -1 && -o.score <= dist(w, target) - 0.3) break;
      if (this.stepTo(w, o.d)) return true;
    }
    return false;
  }

  emote(w, kind, life = 1.4) { w.emote = { kind, t: 0, life }; }

  setState(w, state, timer) { w.state = state; w.timer = timer; }

  update(dt) {
    this.announceRare();
    const sc = this.scene;
    const pl = sc.player;
    const weather = WEATHERS[sc.weather?.kind] ?? {};
    const riding = sc.game.state.riding;
    const dark = sc.map.dark || sc.map.night;

    // Repeuplement progressif hors du champ du joueur
    this.respawn -= dt;
    if (this.respawn <= 0) {
      this.respawn = rand(5, 10);
      for (const h of Object.values(this.habitats)) {
        if (this.list.filter((w) => w.habitat === h).length < this.target(h)) { this.spawn(h); break; }
      }
    }

    for (const w of this.list) {
      w.phase += dt;
      if (w.appear < 1) w.appear = Math.min(1, w.appear + dt * 1.6);
      if (w.emote && (w.emote.t += dt) > w.emote.life) w.emote = null;
      if (w.moving) {
        const k = w.speed * dt;
        w.px += Math.sign(w.x - w.px) * Math.min(k, Math.abs(w.x - w.px));
        w.py += Math.sign(w.y - w.py) * Math.min(k, Math.abs(w.y - w.py));
        if (w.px === w.x && w.py === w.y) w.moving = false;
        else continue;
      }
      if (sc.busy()) continue; // dialogue, menu, combat qui se prépare : tout le monde se fige
      w.timer -= dt;
      const d = dist(w, pl);

      // --- Réactions au joueur ---
      if (riding && d < 5 && w.state !== 'flee') {
        // Le moteur de la voiturette fait fuir tout le monde (et réveille les dormeurs)
        this.emote(w, 'sweat'); this.setState(w, 'flee', rand(1.5, 2.5)); w.threat = pl;
      } else if (w.state === 'sleep') {
        // On peut s'approcher à pas de loup d'une bouteille endormie
      } else if (w.bold && !riding && sc.canEngage() && d <= 4 * (weather.aggressive ?? 1) && ['idle', 'wander', 'play'].includes(w.state)) {
        this.emote(w, '!', 0.9); this.setState(w, 'alert', 0.55);
        if (w.partner) { w.partner.partner = null; w.partner = null; }
      } else if (!w.bold && d <= 2.5 && ['idle', 'wander', 'play'].includes(w.state)) {
        this.emote(w, 'sweat'); this.setState(w, 'flee', rand(1.8, 3)); w.threat = pl;
        if (w.partner) { w.partner.partner = null; w.partner = null; }
      }

      // --- Routines ---
      switch (w.state) {
        case 'idle':
          if (w.timer > 0) break;
          this.chooseRoutine(w, weather, dark);
          break;
        case 'wander':
          if (w.timer > 0) break;
          w.speed = 2.4;
          if (w.steps-- <= 0 || !this.stepTo(w, Math.random() < 0.6 ? w.dir : pick(Object.keys(DIRS)))) this.setState(w, 'idle', rand(1, 3.5));
          else w.timer = rand(0.05, 0.5);
          break;
        case 'sleep':
          if (w.timer <= 0) { this.setState(w, 'idle', rand(0.5, 1.5)); this.emote(w, '…', 1); }
          else if (!w.emote) this.emote(w, 'z', 2.2);
          break;
        case 'alert':
          if (w.timer <= 0) { this.setState(w, 'hunt', 7); }
          break;
        case 'hunt':
          w.speed = 4.2;
          if (manhattan(w, pl) <= 1 && sc.canEngage()) { sc.engageWild(w); return; }
          if (w.timer <= 0 || d > 8 || !sc.canEngage()) { this.emote(w, '…'); this.setState(w, 'idle', rand(2, 4)); w.bold = Math.random() < 0.5; break; }
          if (!this.stepToward(w, pl)) w.timer -= 0.4;
          break;
        case 'flee':
          w.speed = 4.4;
          if (w.timer <= 0) { this.setState(w, 'idle', rand(1, 3)); break; }
          this.stepToward(w, w.threat ?? pl, -1);
          break;
        case 'play':
          this.updatePlay(w, dt);
          break;
        case 'chase': {
          w.speed = 3.6;
          const p = w.partner;
          if (!p || w.timer <= 0) { this.endSocial(w); break; }
          if (manhattan(w, p) <= 1) {
            this.emote(w, '♪'); this.emote(p, 'sweat');
            this.endSocial(w);
            break;
          }
          this.stepToward(w, p);
          break;
        }
        case 'clink':
          if (w.timer <= 0) this.endSocial(w);
          break;
        default: break;
      }
    }
  }

  chooseRoutine(w, weather, dark) {
    const sleepChance = 0.1 * (weather.sleepy ?? 1) * (dark ? 1.6 : 1) / (weather.active ?? 1);
    const r = Math.random();
    if (r < sleepChance) { this.setState(w, 'sleep', rand(6, 14)); this.emote(w, 'z', 2.2); return; }
    // Interactions entre bouteilles : trinquer ensemble, ou se courir après (un profil en bat un autre)
    if (r < sleepChance + 0.3) {
      const partner = this.list.find((o) => o !== w && o.habitat === w.habitat && !o.partner
        && ['idle', 'wander'].includes(o.state) && dist(o, w) < 6);
      if (partner) {
        w.partner = partner; partner.partner = w;
        const beats = DB.profiles[species(w.speciesId).profileId]?.beatsId === species(partner.speciesId).profileId;
        if (beats) {
          this.setState(w, 'chase', 4.5); this.emote(w, 'anger');
          this.setState(partner, 'flee', 4.5); partner.threat = w; this.emote(partner, 'sweat');
          partner.partner = null;
        } else {
          this.setState(w, 'play', 6); this.setState(partner, 'play', 6);
          this.emote(w, w.speciesId === partner.speciesId ? '♥' : '♪');
        }
        return;
      }
    }
    w.steps = 1 + Math.floor(Math.random() * 4);
    this.setState(w, 'wander', 0);
  }

  /** Deux bouteilles se rejoignent puis trinquent (petit « tchin » scintillant). */
  updatePlay(w) {
    const p = w.partner;
    w.speed = 2.8;
    if (!p || p.state !== 'play' || w.timer <= 0) return this.endSocial(w);
    if (manhattan(w, p) <= 1) {
      for (const o of [w, p]) {
        o.dir = o.x < (o === w ? p : w).x ? 'right' : o.x > (o === w ? p : w).x ? 'left' : o.y < (o === w ? p : w).y ? 'down' : 'up';
        this.setState(o, 'clink', 2.2);
      }
      w.clinkAt = { x: (w.x + p.x) / 2, y: (w.y + p.y) / 2, t: 0 };
      this.emote(p, w.speciesId === p.speciesId ? '♥' : '♪', 1.6);
      return;
    }
    if (!this.stepToward(w, p)) w.timer -= 0.5;
  }

  endSocial(w) {
    const p = w.partner;
    for (const o of [w, p]) if (o) { o.partner = null; o.clinkAt = null; if (['play', 'chase', 'clink'].includes(o.state)) this.setState(o, 'idle', rand(1.5, 4)); }
  }

  /** Éléments à trier par profondeur avec les PNJ. */
  actors(ctx, camX, camY, t) {
    return this.list.filter((w) => w.px * TILE - camX > -24 && w.px * TILE - camX < 344 && w.py * TILE - camY > -24 && w.py * TILE - camY < 264)
      .map((w) => ({ y: w.py, draw: () => this.drawWild(ctx, w, w.px * TILE - camX, w.py * TILE - camY, t) }));
  }

  drawWild(ctx, w, x, y, t) {
    const s = w.phase;
    const hop = w.moving ? Math.abs(Math.sin(s * 14)) * 2 : w.state === 'clink' ? Math.abs(Math.sin(s * 9)) * 1.6 : 0;
    let tilt = w.moving ? Math.sin(s * 14) * 0.12 : Math.sin(s * 1.7) * 0.03;
    if (w.state === 'clink') tilt = (w.dir === 'left' ? -1 : w.dir === 'right' ? 1 : 0) * (0.15 + Math.max(0, Math.sin(s * 6)) * 0.18);
    if (w.state === 'alert') tilt = Math.sin(s * 40) * 0.08;
    drawCritter(ctx, w.speciesId, x, y, {
      hop, tilt, sleep: w.state === 'sleep', appear: w.appear, aged: w.aged,
      shiver: this.scene.weather?.kind === 'gel' ? 0.4 : 0, millesime: w.millesime,
    });
    if (w.millesime) {
      // Étincelles dorées qui tournent autour de la bouteille
      for (let i = 0; i < 3; i++) {
        const a = s * 2.2 + (i * Math.PI * 2) / 3, k = 0.5 + 0.5 * Math.sin(s * 5 + i * 2);
        drawSpark(ctx, x + 8 + Math.cos(a) * 8, y + 4 - hop + Math.sin(a) * 5, 1 + k * 1.6, i % 2 ? '#fff6c8' : '#ffd76a');
      }
    }
    if (w.clinkAt) {
      // Tchin ! étincelle entre les deux verres
      const k = (s * 2) % 1;
      const cx = w.clinkAt.x * TILE - (w.px * TILE - x) + 8, cy = w.clinkAt.y * TILE - (w.py * TILE - y) + 2;
      drawSpark(ctx, cx, cy - 2, 2.5 * Math.sin(k * Math.PI), '#fff6c8');
    }
    if (w.emote) drawEmote(ctx, w.emote, x + 8, y - 8 - hop);
  }
}

// =====================================================================
// Compagnon : la première bouteille de l'équipe suit le joueur
// =====================================================================
export class Companion {
  constructor(scene) {
    this.scene = scene;
    const pl = scene.player;
    const [dx, dy] = DIRS[pl.dir];
    const bx = pl.x - dx, by = pl.y - dy;
    const free = !scene.blocked(bx, by) && !scene.npcAt(bx, by);
    this.x = free ? bx : pl.x; this.y = free ? by : pl.y;
    this.px = this.x; this.py = this.y;
    this.dir = pl.dir; this.moving = false; this.speed = 7;
    this.emote = null; this.phase = 0; this.scan = 0.8; this.ambient = rand(6, 10);
    this.known = new Set(); // ce qui a déjà été signalé sur cette carte
    this.cooldown = 0;
  }

  get creature() { return this.scene.game.state.team[0] ?? null; }
  get visible() { return !!this.creature && !this.scene.game.state.riding; }

  /** Le joueur quitte (ox, oy) : le compagnon prend sa place. */
  follow(ox, oy, speed) {
    if (this.x === ox && this.y === oy) return;
    if (Math.abs(this.x - ox) + Math.abs(this.y - oy) > 2) { this.x = this.px = ox; this.y = this.py = oy; return; }
    this.dir = ox > this.x ? 'right' : ox < this.x ? 'left' : oy > this.y ? 'down' : 'up';
    this.x = ox; this.y = oy; this.moving = true; this.speed = speed;
  }

  emoteNow(kind, life = 1.5) { this.emote = { kind, t: 0, life }; }

  update(dt) {
    this.phase += dt;
    if (this.emote && (this.emote.t += dt) > this.emote.life) this.emote = null;
    if (this.moving) {
      const k = this.speed * dt;
      this.px += Math.sign(this.x - this.px) * Math.min(k, Math.abs(this.x - this.px));
      this.py += Math.sign(this.y - this.py) * Math.min(k, Math.abs(this.y - this.py));
      if (this.px === this.x && this.py === this.y) this.moving = false;
    }
    const c = this.creature;
    if (!c || this.scene.busy()) return;
    this.cooldown -= dt;
    this.scan -= dt;
    if (this.scan > 0) return;
    this.scan = 0.4;
    if (c.hp <= 0) { if (!this.emote && Math.random() < 0.08) this.emoteNow('…', 2); return; }
    this.react();
  }

  /** Flair et vigilance : objets cachés, curiosités, cachettes habitées, dangers, météo. */
  react() {
    const sc = this.scene;
    const st = sc.game.state;
    const me = { x: this.x, y: this.y };
    const name = this.creature.name;
    // Danger : dresseur pas encore battu dans les parages, ou bouteille sauvage qui charge
    for (const n of sc.npcs) {
      if (n.kind !== 'trainer' || st.flags[`beaten_${n.id}`] || manhattan(n, me) > 6) continue;
      const key = `trainer_${n.id}`;
      if (this.known.has(key)) continue;
      this.known.add(key);
      this.emoteNow('danger', 1.8);
      this.face(n);
      sc.toast(`${name} se raidit : un dresseur guette dans le coin.`);
      return;
    }
    const hunter = sc.wildlife?.list.find((w) => (w.state === 'hunt' || w.state === 'alert') && dist(w, me) < 6);
    if (hunter && this.cooldown <= 0) { this.cooldown = 3; this.emoteNow('danger', 1.2); this.face(hunter); return; }

    // Trouvailles : objet caché, curiosité pas encore notée, cachette habitée
    const finds = sc.hiddenThings();
    let best = null;
    for (const f of finds) { const d = manhattan(f, me); if (d <= 4 && (!best || d < best.d)) best = { ...f, d }; }
    if (best) {
      if (!this.known.has(best.key)) {
        this.known.add(best.key);
        this.emoteNow('?', 1.6);
        this.face(best);
        sc.toast(best.lair ? `${name} fixe ${best.label} : quelque chose bouge dedans…` : `${name} flaire quelque chose par ici…`);
        return;
      }
      if (best.d <= 1 && this.cooldown <= 0) { this.cooldown = 2.5; this.face(best); this.emoteNow('spark', 1.2); return; }
    }

    // Environnement : météo, eau, bouteilles de la même espèce
    this.ambient -= 0.4;
    if (this.ambient > 0 || this.emote) return;
    this.ambient = rand(7, 12);
    const kind = sc.weather?.kind;
    const twin = sc.wildlife?.list.find((w) => w.speciesId === this.creature.speciesId && dist(w, me) < 4);
    if (twin) { this.emoteNow('♥'); this.face(twin); return; }
    const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileAt(sc.map, this.x + dx, this.y + dy) === '~');
    if (nearWater) return this.emoteNow(sc.frozen ? '?' : '♪');
    const byWeather = { pluie: 'drop', orage: 'danger', gel: 'snow', canicule: 'sweat', brouillard: '…', clair: '♪' }[kind];
    if (byWeather) this.emoteNow(byWeather, 1.6);
    else if (Math.random() < 0.5) this.emoteNow('♪');
  }

  face(target) {
    const dx = target.x - this.x, dy = target.y - this.y;
    this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }

  /** Ce que le compagnon répond quand on lui parle. */
  talk() {
    const sc = this.scene;
    const c = this.creature;
    if (c.hp <= 0) return [`${c.name} est K.O. et se laisse traîner... Un passage chez un soigneur s'impose.`];
    const finds = sc.hiddenThings();
    const lines = [];
    const kind = sc.weather?.kind;
    const mood = {
      pluie: `${c.name} laisse la pluie ruisseler sur son étiquette.`,
      orage: `${c.name} sursaute à chaque coup de tonnerre.`,
      gel: `${c.name} grelotte. Son contenu est glacé à point.`,
      canicule: `${c.name} cherche l'ombre. Il fait trop chaud pour une bouteille.`,
      brouillard: `${c.name} scrute la brume avec méfiance.`,
      clair: `${c.name} brille au soleil, de bonne humeur.`,
    }[kind] ?? `${c.name} te regarde et attend la suite de l'aventure.`;
    lines.push(mood);
    if (!finds.length) lines.push(`${c.name} n'a rien flairé de spécial dans le coin.`);
    else {
      const me = { x: this.x, y: this.y };
      const f = finds.reduce((a, b) => (manhattan(a, me) < manhattan(b, me) ? a : b));
      const dx = f.x - this.x, dy = f.y - this.y;
      const ns = dy < -2 ? 'nord' : dy > 2 ? 'sud' : '';
      const ew = dx < -2 ? 'ouest' : dx > 2 ? 'est' : '';
      const where = ns && ew ? `le ${ns}-${ew}` : ns || ew ? `l'${ns || ew}`.replace("l'nord", 'le nord').replace("l'sud", 'le sud') : 'tout près';
      lines.push(`${c.name} tire vers ${where}... Il y a encore ${finds.length} trouvaille${finds.length > 1 ? 's' : ''} à flairer sur cette carte.`);
    }
    return lines;
  }

  actor(ctx, camX, camY, t) {
    if (!this.visible) return null;
    const x = this.px * TILE - camX, y = this.py * TILE - camY;
    return {
      y: this.py - 0.01,
      draw: () => {
        const c = this.creature;
        const ko = c.hp <= 0;
        const hop = this.moving ? Math.abs(Math.sin(this.phase * 15)) * 1.8 : 0;
        drawCritter(ctx, c.speciesId, x, y, {
          hop, tilt: ko ? 0.35 : this.moving ? Math.sin(this.phase * 15) * 0.1 : Math.sin(this.phase * 1.5) * 0.04,
          grey: ko, shiver: this.scene.weather?.kind === 'gel' ? 0.6 : 0, companion: true, millesime: !ko && c.millesime,
        });
        if (this.emote) drawEmote(ctx, this.emote, x + 8, y - 8 - hop);
      },
    };
  }
}

// =====================================================================
// Rendu partagé
// =====================================================================
/** Petite bouteille posée sur la carte (ombre, sautillement, sommeil, apparition). */
export function drawCritter(ctx, speciesId, x, y, o = {}) {
  const cx = x + 8, base = y + 14;
  const h = DB.cocktails?.[speciesId] ? 18 : 15; // les verres sont dessinés à 85 %
  ctx.save();
  // Ombre
  ctx.fillStyle = `rgba(0,0,0,${0.22 * (o.appear ?? 1)})`;
  ctx.beginPath(); ctx.ellipse(cx, base, o.sleep ? 6.5 : 4.5 - (o.hop ?? 0) * 0.5, 1.6, 0, 0, Math.PI * 2); ctx.fill();
  // Halo doré discret autour du compagnon
  if (o.companion && !o.grey) {
    ctx.fillStyle = 'rgba(255,220,140,.12)';
    ctx.beginPath(); ctx.ellipse(cx, base, 7, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  const shiver = o.shiver ? Math.sin(performance.now() / 30) * o.shiver * 0.5 : 0;
  ctx.translate(cx + shiver, base - (o.hop ?? 0));
  if (o.sleep) { ctx.translate(-1, -2.2); ctx.rotate(-Math.PI / 2 + 0.12); }
  else ctx.rotate(o.tilt ?? 0);
  const a = o.appear ?? 1;
  if (a < 1) { ctx.globalAlpha = a; ctx.scale(0.6 + a * 0.4, 0.6 + a * 0.4); }
  if (o.grey) ctx.filter = 'grayscale(1) brightness(.8)';
  else if (o.millesime) ctx.filter = 'drop-shadow(0 0 1.5px #ffd76a) saturate(1.25) brightness(1.12)';
  drawCreatureSprite(ctx, speciesId, 0, 0, h);
  ctx.filter = 'none';
  // Les bouteilles vieillies portent un voile de poussière
  if (o.aged) {
    ctx.globalAlpha = 0.35 * a;
    ctx.fillStyle = '#c8b89a';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.75, 3.2, 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawSpark(ctx, x, y, r, color) {
  if (r <= 0.05) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.25, y - r * 0.25); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.25, y + r * 0.25);
  ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.25, y + r * 0.25); ctx.lineTo(x - r, y); ctx.lineTo(x - r * 0.25, y - r * 0.25);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** Bulles d'émotion : ! ? ♥ ♪ z … et petits pictos (goutte, flocon, colère, étincelle). */
export function drawEmote(ctx, e, x, y) {
  const k = e.t / e.life;
  const pop = Math.min(1, e.t * 7) * (k > 0.85 ? (1 - k) / 0.15 : 1);
  if (pop <= 0) return;
  ctx.save();
  ctx.translate(x, y - Math.min(1, e.t * 5) * 2);
  if (e.kind === 'z') {
    ctx.fillStyle = 'rgba(235,240,255,.9)';
    ctx.font = '600 5px Inter, sans-serif';
    for (let i = 0; i < 3; i++) {
      const p = ((e.t * 0.7 + i / 3) % 1);
      ctx.globalAlpha = Math.sin(p * Math.PI);
      ctx.fillText('z', 3 + p * 5 + Math.sin(p * 6) * 1.2, 4 - p * 9);
    }
    ctx.restore();
    return;
  }
  if (e.kind === 'sweat' || e.kind === 'drop') {
    ctx.globalAlpha = pop;
    ctx.fillStyle = e.kind === 'drop' ? '#8fc4ff' : '#bfe3ff';
    const dy = e.kind === 'drop' ? (e.t * 6) % 4 : 0;
    ctx.beginPath(); ctx.moveTo(6, 2 + dy); ctx.quadraticCurveTo(8.6, 6 + dy, 6, 7 + dy); ctx.quadraticCurveTo(3.4, 6 + dy, 6, 2 + dy); ctx.fill();
    ctx.restore();
    return;
  }
  if (e.kind === 'snow') {
    ctx.globalAlpha = pop;
    ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI + e.t; ctx.beginPath(); ctx.moveTo(5 + Math.cos(a) * 2.4, 1 + Math.sin(a) * 2.4); ctx.lineTo(5 - Math.cos(a) * 2.4, 1 - Math.sin(a) * 2.4); ctx.stroke(); }
    ctx.restore();
    return;
  }
  if (e.kind === 'anger') {
    ctx.globalAlpha = pop;
    ctx.strokeStyle = '#e04848'; ctx.lineWidth = 1; ctx.lineCap = 'round';
    const s = 1 + Math.sin(e.t * 16) * 0.15;
    ctx.translate(6, -1); ctx.scale(s, s);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(a * 0.8, b * 2.4); ctx.quadraticCurveTo(a * 0.8, b * 0.8, a * 2.4, b * 0.8); ctx.stroke(); }
    ctx.restore();
    return;
  }
  if (e.kind === 'spark') {
    drawSpark(ctx, 5, -1, 3 * pop * (0.7 + Math.sin(e.t * 12) * 0.3), '#ffe58a');
    ctx.restore();
    return;
  }
  // Bulle ronde
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(255,253,246,.96)';
  ctx.strokeStyle = 'rgba(40,28,20,.8)'; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.roundRect(-4.5, -9, 9, 8.5, 3.5); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1.5, -0.6); ctx.lineTo(0, 1.6); ctx.lineTo(1.4, -0.6); ctx.fill();
  const glyph = { '!': ['!', '#d63a3a'], danger: ['!', '#d63a3a'], '?': ['?', '#3a6ad6'], '…': ['…', '#5a4a40'] }[e.kind];
  if (glyph) {
    ctx.fillStyle = glyph[1];
    ctx.font = '800 7px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(glyph[0], 0, -4.4);
  } else if (e.kind === '♥') {
    ctx.fillStyle = '#e0457a';
    ctx.beginPath(); ctx.moveTo(0, -2.2); ctx.bezierCurveTo(-3.6, -4.6, -2.2, -8, 0, -6.2); ctx.bezierCurveTo(2.2, -8, 3.6, -4.6, 0, -2.2); ctx.fill();
  } else if (e.kind === '♪') {
    ctx.fillStyle = '#7a4ac0'; ctx.strokeStyle = '#7a4ac0'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(-1, -3, 1.4, 1, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.3, -3.2); ctx.lineTo(0.3, -7.4); ctx.lineTo(2.3, -6.6); ctx.stroke();
  }
  ctx.restore();
}

/** Indice de cachette habitée : petites bulles ou poussière qui s'échappent de temps en temps. */
export function drawLairHint(ctx, lair, x, y, t) {
  const s = t / 1000 + lair.x * 0.37 + lair.y * 0.71;
  const cyc = s % 3.2;
  if (cyc > 1.4) return;
  const k = cyc / 1.4;
  ctx.save();
  const col = lair.kind === 'fut' || lair.kind === 'foudre' ? '255,214,140' : '230,230,240';
  for (let i = 0; i < 3; i++) {
    const p = Math.min(1, k * 1.4 - i * 0.18);
    if (p <= 0) continue;
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.8;
    ctx.fillStyle = `rgba(${col},1)`;
    ctx.beginPath(); ctx.arc(x + 5 + i * 3 + Math.sin(p * 5 + i) * 1.2, y + 4 - p * 9, 0.8 + i * 0.25, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export { liquidColor };
