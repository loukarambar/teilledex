// Introduction façon jeu de capture classique, avec l'univers de TeilleDex :
//  1. IntroScene : écran d'accueil (active le son), logo du studio, étoile filante, duel de deux bouteilles,
//     puis arrivée du titre. Entrée passe la cinématique.
//  2. ProfIntroScene : pour une nouvelle partie, le Professeur Alambic présente le monde, demande le prénom
//     du joueur, présente le rival, puis le joueur « rétrécit » et l'aventure commence.
import { input } from './input.js';
import { W, H, glass, text, dialogBox, dialogAdvance, menu, moveIndex, SERIF, GOLD, CREAM } from './ui.js';
import { sfx } from './sfx.js';
import { playMusic, stopMusic } from './audio.js';
import { drawCreatureSprite } from './sprites.js';
import { drawCharacter } from './characters.js';
import { DB } from './data.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k) => 1 - (1 - clamp(k)) ** 3;
const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const win = (t, a, b) => clamp((t - a) / (b - a));
const hash = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

function star(ctx, x, y, r, color = '#fff6c8', a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const ang = (i * Math.PI) / 4, rr = i % 2 ? r * 0.28 : r; ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); }
  ctx.fill(); ctx.restore();
}

function logoText(ctx, str, x, y, size, shine = -1) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `800 ${size}px ${SERIF}`;
  ctx.lineWidth = size / 7; ctx.strokeStyle = '#2a1608'; ctx.lineJoin = 'round';
  ctx.strokeText(str, x, y);
  const g = ctx.createLinearGradient(0, y - size, 0, y + 4);
  g.addColorStop(0, '#fff2c8'); g.addColorStop(0.5, '#e8c06a'); g.addColorStop(1, '#9a6a28');
  ctx.fillStyle = g; ctx.shadowColor = 'rgba(255,200,110,.6)'; ctx.shadowBlur = 16;
  ctx.fillText(str, x, y);
  if (shine >= 0 && shine <= 1) {
    // Reflet qui balaie le logo
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-atop';
    const w = ctx.measureText(str).width, sx = x - w / 2 - 30 + (w + 60) * shine;
    const sg = ctx.createLinearGradient(sx - 18, 0, sx + 18, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg; ctx.fillText(str, x, y);
  }
  ctx.restore();
}

// =====================================================================
// 1. Cinématique d'ouverture
// =====================================================================
const T_STUDIO = 0, T_STAR = 2.6, T_DUEL = 5.0, T_FLASH = 10.8, T_LOGO = 12.2;

export class IntroScene {
  constructor(game, onDone) {
    this.game = game; this.onDone = onDone;
    this.started = false; this.t = 0; this.cues = new Set();
    this.foe = 'B09'; this.hero = 'B01';
    this.click = () => this.start();
    window.addEventListener('pointerdown', this.click);
  }
  start() {
    if (this.started) return;
    this.started = true;
    window.removeEventListener('pointerdown', this.click);
    playMusic('intro', { restart: true }); // « Bouteille en l'air », du début de l'intro jusqu'à sa fin
  }
  cue(name, at, fn) { if (this.t >= at && !this.cues.has(name)) { this.cues.add(name); fn(); } }
  update(dt) {
    const any = ['ok', 'back', 'up', 'down', 'left', 'right'].some((k) => input.wasPressed(k));
    if (!this.started) { if (any) this.start(); return; }
    this.t += dt;
    if (input.wasPressed('ok') || input.wasPressed('back')) {
      if (this.t < T_LOGO) { this.t = T_LOGO; for (const c of ['studio', 'star', 'duel', 'alert', 'dash', 'hit', 'jump', 'flash']) this.cues.add(c); }
      else if (this.t > T_LOGO + 1) { sfx('open'); stopMusic(); this.onDone(); return; }
    }
    this.cue('studio', T_STUDIO + 0.7, () => sfx('rare'));
    this.cue('star', T_STAR + 0.3, () => sfx('throw'));
    this.cue('starburst', T_STAR + 1.9, () => sfx('chain'));
    this.cue('alert', T_DUEL + 1.6, () => sfx('alert'));
    this.cue('dash', T_DUEL + 3.4, () => sfx('swing'));
    this.cue('hit', T_DUEL + 4.0, () => sfx('superhit'));
    this.cue('jump', T_DUEL + 4.6, () => sfx('swing'));
    this.cue('flash', T_FLASH, () => sfx('evolve'));
    this.cue('logo', T_LOGO + 0.7, () => sfx('medal'));
  }

  draw(ctx, t) {
    if (!this.started) return this.drawGate(ctx, t);
    const s = this.t;
    if (s < T_STAR) this.drawStudio(ctx, s - T_STUDIO);
    else if (s < T_DUEL) this.drawStar(ctx, s - T_STAR);
    else if (s < T_LOGO) this.drawDuel(ctx, s - T_DUEL, t);
    else this.drawLogo(ctx, s - T_LOGO, t);
    // Fondu au noir entre les plans
    const cuts = [T_STAR, T_DUEL];
    for (const c of cuts) { const k = 1 - Math.abs(s - c) / 0.35; if (k > 0) { ctx.fillStyle = `rgba(0,0,0,${k})`; ctx.fillRect(0, 0, W, H); } }
    // Grand éclair blanc
    const f = s < T_FLASH ? 0 : 1 - win(s, T_FLASH + 0.2, T_LOGO + 0.4);
    if (f > 0) { ctx.fillStyle = `rgba(255,255,255,${f})`; ctx.fillRect(0, 0, W, H); }
    if (s < T_LOGO) text(ctx, 'Entrée : passer', W - 54, H - 11, 'rgba(255,255,255,.35)', 5.5, 600);
  }

  drawGate(ctx, t) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const a = 0.35 + 0.25 * Math.sin(t / 700);
    ctx.save(); ctx.globalAlpha = 0.5; logoText(ctx, DB.config.gameTitle, W / 2, 112, 26); ctx.restore();
    ctx.save(); ctx.textAlign = 'center'; ctx.font = '600 8px Inter, sans-serif'; ctx.fillStyle = `rgba(243,234,216,${0.4 + a})`;
    ctx.fillText('Appuie sur une touche', W / 2, 150);
    ctx.font = '500 5.5px Inter, sans-serif'; ctx.fillStyle = 'rgba(243,234,216,.35)';
    ctx.fillText('Le son démarre avec ta première touche · M : couper le son', W / 2, 164);
    ctx.restore();
  }

  drawStudio(ctx, s) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const a = smooth(win(s, 0.2, 0.8)) * (1 - smooth(win(s, 2.0, 2.5)));
    ctx.save(); ctx.globalAlpha = a;
    // Capsule de bouteille stylisée
    const cx = W / 2, cy = 100;
    ctx.fillStyle = '#c8a050';
    ctx.beginPath();
    for (let i = 0; i < 21; i++) { const ang = (i / 21) * Math.PI * 2, r = i % 2 ? 17 : 19; ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r); }
    ctx.fill();
    ctx.fillStyle = '#7a1e22'; ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6e2b0'; ctx.font = `800 12px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('C', cx, cy + 1);
    ctx.font = '700 9px Inter, sans-serif'; ctx.fillStyle = '#f3ead8';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('COMPTOIR STUDIO', cx, cy + 34);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.font = '500 6px Inter, sans-serif'; ctx.fillStyle = 'rgba(243,234,216,.6)'; ctx.fillText('présente', cx, cy + 46);
    ctx.restore();
    // Éclat qui traverse la capsule
    const k = win(s, 0.6, 1.3);
    if (k > 0 && k < 1) star(ctx, cx - 22 + k * 44, cy - 14 + k * 8, 6 * Math.sin(k * Math.PI), '#fffbe6');
  }

  drawStar(ctx, s) {
    // Ciel étoilé au-dessus des toits du Bourg ; une étoile filante tombe derrière les collines
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#060818'); g.addColorStop(0.7, '#1a1438'); g.addColorStop(1, '#2a1830');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { const a = 0.3 + 0.5 * hash(i) * (0.6 + 0.4 * Math.sin(s * 3 + i)); ctx.fillStyle = `rgba(255,255,240,${a})`; ctx.fillRect(hash(i + 1) * W, hash(i + 2) * 150, 0.9, 0.9); }
    // Silhouettes : collines, toits, une bouteille géante sur l'enseigne du bar
    ctx.fillStyle = '#0c0a16';
    ctx.beginPath(); ctx.moveTo(0, 190); ctx.quadraticCurveTo(80, 160, 160, 185); ctx.quadraticCurveTo(240, 205, 320, 175); ctx.lineTo(320, 240); ctx.lineTo(0, 240); ctx.fill();
    for (const [x, w, h] of [[30, 34, 26], [80, 28, 34], [200, 40, 28], [258, 30, 38]]) { ctx.fillRect(x, 200 - h, w, h + 40); ctx.beginPath(); ctx.moveTo(x - 4, 200 - h); ctx.lineTo(x + w / 2, 200 - h - 14); ctx.lineTo(x + w + 4, 200 - h); ctx.fill(); }
    ctx.fillStyle = '#ffcf70'; for (const [x, y] of [[40, 186], [92, 178], [212, 186], [266, 176]]) ctx.fillRect(x, y, 4, 5);
    // L'étoile filante
    const k = ease(win(s, 0.2, 1.8));
    if (k < 1) {
      const x = 330 - k * 230, y = 10 + k * 140;
      const tr = ctx.createLinearGradient(x, y, x + 70, y - 42);
      tr.addColorStop(0, 'rgba(255,240,180,.9)'); tr.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.strokeStyle = tr; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 70, y - 42); ctx.stroke();
      star(ctx, x, y, 5, '#fffbe6');
    }
    // Éclat d'impact derrière la colline
    const b = win(s, 1.85, 2.4);
    if (b > 0) { const r = 4 + b * 40; const rg = ctx.createRadialGradient(100, 150, 0, 100, 150, r); rg.addColorStop(0, `rgba(255,240,190,${1 - b})`); rg.addColorStop(1, 'rgba(255,240,190,0)'); ctx.fillStyle = rg; ctx.fillRect(100 - r, 150 - r, r * 2, r * 2); }
  }

  drawDuel(ctx, s, t) {
    // Décor : comptoir qui défile, lignes de vitesse
    const pan = s * 60;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#3a1c2a'); g.addColorStop(0.55, '#7a3a2a'); g.addColorStop(1, '#2a1410');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) { const x = ((i * 47 - pan * 0.5) % 360 + 360) % 360 - 20; ctx.fillStyle = 'rgba(255,200,120,.08)'; ctx.fillRect(x, 30, 12, 120); }
    ctx.fillStyle = '#5a3420'; ctx.fillRect(0, 168, W, 72);
    ctx.fillStyle = 'rgba(255,220,170,.25)'; ctx.fillRect(0, 168, W, 1.5);
    for (let i = 0; i < 9; i++) { const x = ((i * 61 - pan * 1.4) % 380 + 380) % 380 - 30; ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, 182, 30, 3); }
    const dash = win(s, 3.4, 4.0) > 0 && s < 4.6;
    if (dash) for (let i = 0; i < 18; i++) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(((i * 53 + s * 900) % 360) - 20, 20 + hash(i) * 150, 40 + hash(i + 3) * 40, 1); }
    // Tremblement à l'impact
    const shake = s > 4.0 && s < 4.4 ? Math.sin(s * 120) * 4 : 0;
    ctx.save(); ctx.translate(shake, 0);
    // Bouteille de droite (adversaire) : entrée, élan, charge
    let fx = 320 + 80 - ease(win(s, 0, 1.2)) * 150;
    fx += Math.sin(win(s, 2.6, 3.4) * Math.PI) * 18;
    fx -= ease(win(s, 3.4, 4.0)) * 120;
    fx += ease(win(s, 4.0, 4.6)) * 110;
    const fy = 168 - Math.abs(Math.sin(s * 5)) * (s < 2.6 ? 3 : 0);
    drawCreatureSprite(ctx, this.foe, fx, fy, 70);
    // Bouteille de gauche (héroïne) : entrée, encaisse, grand saut
    let hx = -80 + ease(win(s, 0.2, 1.4)) * 170;
    hx -= Math.sin(win(s, 4.0, 4.4) * Math.PI) * 24;
    const jump = win(s, 4.6, 5.8);
    const hy = 168 - Math.sin(jump * Math.PI) * 78;
    ctx.save();
    ctx.translate(hx, hy - 35); ctx.rotate(jump > 0 && jump < 1 ? jump * Math.PI * 2 : 0); ctx.translate(-hx, -(hy - 35));
    drawCreatureSprite(ctx, this.hero, hx + jump * 60, hy, 70);
    ctx.restore();
    ctx.restore();
    // « ! » au-dessus des deux bouteilles
    if (s > 1.6 && s < 2.5) for (const x of [hx, fx]) { glass(ctx, x - 6, 74, 12, 14, 3); text(ctx, '!', x - 1.5, 76, '#ffd76a', 10, 900); }
    // Choc
    const hit = win(s, 4.0, 4.35);
    if (hit > 0 && hit < 1) { ctx.fillStyle = `rgba(255,255,255,${1 - hit})`; ctx.fillRect(0, 0, W, H); for (let i = 0; i < 10; i++) star(ctx, 120 + Math.cos(i) * 40 * hit, 120 + Math.sin(i * 1.7) * 30 * hit, 6 * (1 - hit)); }
    // Bandes noires de cinéma
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 22); ctx.fillRect(0, H - 22, W, 22);
  }

  drawLogo(ctx, s, t) {
    // Rayons dorés qui tournent derrière le logo
    const g = ctx.createRadialGradient(W / 2, 92, 10, W / 2, 92, 260);
    g.addColorStop(0, '#5a2a1a'); g.addColorStop(1, '#120a0c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 92); ctx.rotate(t / 6000);
    for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.fillStyle = i % 2 ? 'rgba(255,200,110,.07)' : 'rgba(255,200,110,.02)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, -300); ctx.lineTo(30, -300); ctx.fill(); }
    ctx.restore();
    // Parade de bouteilles en bas de l'écran
    const ids = [...Object.keys(DB.bottles), ...Object.keys(DB.cocktails)];
    const off = (t / 40) % 34;
    for (let i = 0; i < 12; i++) {
      const id = ids[(Math.floor(t / 40 / 34) + i) % ids.length];
      drawCreatureSprite(ctx, id, i * 34 - off, 228 + Math.abs(Math.sin(t / 300 + i)) * -3, 34);
    }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 196, W, 2);
    // Logo qui tombe et rebondit
    const k = win(s, 0.1, 0.8);
    const bounce = k < 1 ? -120 * (1 - ease(k)) : Math.sin(win(s, 0.8, 1.2) * Math.PI) * -6;
    logoText(ctx, DB.config.gameTitle, W / 2, 98 + bounce, 46, win(s, 1.3, 2.0));
    if (s > 0.7 && s < 1.1) { const a = 1 - win(s, 0.7, 1.1); for (let i = 0; i < 12; i++) star(ctx, W / 2 + Math.cos(i * 0.52) * 120 * (1 - a), 86 + Math.sin(i * 0.52) * 50 * (1 - a), 5 * a); }
    const sub = smooth(win(s, 1.4, 2.0));
    ctx.save(); ctx.globalAlpha = sub; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(217,181,106,.7)'; ctx.fillRect(W / 2 - 70, 108, 140, 0.7);
    ctx.font = `600 9px ${SERIF}`; ctx.fillStyle = '#f3ead8'; ctx.fillText('Édition Comptoir', W / 2, 122);
    ctx.font = '500 6.5px Inter, sans-serif'; ctx.fillStyle = 'rgba(243,234,216,.7)'; ctx.fillText('Attrapez-les toutes — avec modération', W / 2, 134);
    ctx.restore();
    if (s > 2.2 && Math.floor(t / 450) % 2 === 0) { ctx.save(); ctx.textAlign = 'center'; ctx.font = '700 8px Inter, sans-serif'; ctx.fillStyle = '#ffe9b8'; ctx.fillText('Appuie sur Entrée', W / 2, 164); ctx.restore(); }
  }
}

// =====================================================================
// 2. Le discours du Professeur (nouvelle partie)
// =====================================================================
const NAME_MAX = 10;
const DEFAULT_NAMES = ['Alex', 'Sam', 'Lou', 'Charlie'];

export class ProfIntroScene {
  constructor(game, onDone) {
    this.game = game; this.onDone = onDone;
    this.t = 0; this.stepT = 0; this.i = 0; this.name = '';
    this.steps = this.script();
    this.onKey = (e) => this.typeKey(e);
  }

  script() {
    const P = 'Professeur Alambic';
    return [
      { show: 'prof', text: `${P} : Ah ! Te voilà enfin ! Désolé de t'avoir fait attendre.` },
      { show: 'prof', text: `${P} : Bienvenue dans le monde des bouteilles ! On m'appelle le Professeur Alambic.` },
      { show: 'bottle', text: `${P} : Ce monde est peuplé de créatures étonnantes : les bouteilles... et les cocktails !`, sound: 'rare' },
      { show: 'bottle', text: `${P} : Certains les collectionnent dans leur TeilleDex. D'autres les font s'affronter dans des duels de comptoir.` },
      { show: 'bottle', text: `${P} : Moi, j'étudie leurs arômes et leurs secrets. Toujours avec modération, bien sûr !` },
      { show: 'player', text: `${P} : Mais parlons un peu de toi. Comment t'appelles-tu ?`, ask: 'name' },
      { show: 'player', text: () => `${P} : ${this.name}... c'est bien ça ?`, ask: 'confirm' },
      { show: 'rival', text: `${P} : Et voici Kévin, ton voisin. Il rêve lui aussi de remplir son TeilleDex... sans jamais mettre de glaçon.` },
      { show: 'rival', text: 'Kévin : Ouais, ouais. Je serai le meilleur dresseur de bouteilles du pays. Toi, tu me regarderas gagner !' },
      { show: 'player', text: () => `${P} : ${this.name} ! Ta propre aventure commence maintenant !` },
      { show: 'player', text: `${P} : Un monde de bouteilles et de cocktails t'attend. Rejoins-moi au Bourg-la-Soif : je t'y confierai ta première bouteille !` },
      { show: 'shrink' },
    ];
  }

  get step() { return this.steps[this.i]; }
  textOf(st) { return typeof st.text === 'function' ? st.text() : st.text; }

  next() {
    this.i++; this.stepT = 0;
    const st = this.step;
    if (st?.sound) sfx(st.sound);
    if (st?.ask === 'name') { this.mode = 'name'; this.name = ''; input.typing = true; window.addEventListener('keydown', this.onKey); }
    if (st?.ask === 'confirm') { this.mode = 'confirm'; this.choice = 0; }
    if (st?.show === 'shrink') { sfx('door'); }
  }

  typeKey(e) {
    if (this.mode !== 'name') return;
    if (e.key === 'Backspace') { this.name = this.name.slice(0, -1); e.preventDefault(); sfx('back'); return; }
    if (e.key === 'Enter') return;
    if (e.key.length === 1 && /[\p{L}\- ]/u.test(e.key) && this.name.length < NAME_MAX) {
      this.name += this.name.length ? e.key : e.key.toUpperCase();
      sfx('move');
    }
  }

  update(dt) {
    this.t += dt; this.stepT += dt;
    const st = this.step;
    if (!st) return;
    if (st.show === 'shrink') {
      if (this.stepT > 1.8) { this.game.state.playerName = this.name; this.onDone(); this.i++; }
      return;
    }
    if (this.mode === 'name') {
      if (input.wasPressed('ok')) {
        this.name = this.name.trim() || DEFAULT_NAMES[Math.floor(Math.random() * DEFAULT_NAMES.length)];
        this.mode = null; input.typing = false; window.removeEventListener('keydown', this.onKey);
        sfx('ok'); this.next();
      }
      return;
    }
    if (this.mode === 'confirm') {
      const txt = this.textOf(st);
      this.choice = moveIndex(input, this.choice, 2);
      if (input.wasPressed('ok')) {
        if (!dialogAdvance(txt)) return;
        sfx('ok');
        if (this.choice === 0) { this.mode = null; this.next(); }
        else { this.i -= 2; this.next(); }
      }
      return;
    }
    if (input.wasPressed('ok') && this.stepT > 0.25 && dialogAdvance(this.textOf(st))) { sfx('ok'); this.next(); }
  }

  draw(ctx, t) {
    // Scène : fond sombre, projecteur qui suit les personnages
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#120c12'); g.addColorStop(1, '#241820');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const st = this.step ?? this.steps.at(-1);
    const show = st.show;
    const spotX = show === 'bottle' ? 190 : show === 'rival' ? 200 : 160;
    const sp = ctx.createRadialGradient(spotX, 120, 10, spotX, 120, 150);
    sp.addColorStop(0, 'rgba(255,214,150,.28)'); sp.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,214,150,.08)'; ctx.beginPath(); ctx.ellipse(spotX, 168, 70, 10, 0, 0, Math.PI * 2); ctx.fill();
    const k = ease(Math.min(1, this.stepT / 0.5));
    if (show === 'prof') this.person(ctx, 'professeur_alambic', 160, 168, k, t);
    if (show === 'bottle') {
      this.person(ctx, 'professeur_alambic', 160 - 60 * k, 168, 1, t);
      const pop = ease(Math.min(1, this.stepT / 0.4));
      if (this.stepT < 0.6 && this.steps[this.i - 1]?.show !== 'bottle') for (let i = 0; i < 8; i++) star(ctx, 200 + Math.cos(i * 0.8) * 30 * pop, 120 + Math.sin(i * 0.8) * 30 * pop, 4 * (1 - pop));
      drawCreatureSprite(ctx, 'B01', 205, 166 - Math.abs(Math.sin(t / 400)) * 3, 62 * (this.steps[this.i - 1]?.show === 'bottle' ? 1 : pop));
    }
    if (show === 'player') this.person(ctx, 'player', 160, 168, k, t);
    if (show === 'rival') this.person(ctx, 'kevin', 200, 168, k, t);
    if (show === 'shrink') {
      const s = Math.min(1, this.stepT / 1.2);
      this.person(ctx, 'player', 160, 168 - s * 20, 1, t, 1 - s * 0.85);
      if (this.stepT > 1.1) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, (this.stepT - 1.1) / 0.6)})`; ctx.fillRect(0, 0, W, H); }
      return;
    }
    if (this.mode === 'name') return this.drawNameEntry(ctx, t);
    dialogBox(ctx, this.textOf(st));
    if (this.mode === 'confirm') menu(ctx, W - 74, H - 92, 68, ['Oui', 'Non'], this.choice);
  }

  /** Personnage en grand, qui glisse en place (k) ; scale pour l'effet de rétrécissement final. */
  person(ctx, style, cx, baseY, k, t, scale = 1) {
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(cx + (1 - k) * 40, baseY);
    ctx.scale(4.2 * scale, 4.2 * scale);
    drawCharacter(ctx, -8, -15, style, 'down', 0, t, 0);
    ctx.restore();
  }

  drawNameEntry(ctx, t) {
    dialogBox(ctx, 'Professeur Alambic : Mais parlons un peu de toi. Comment t\'appelles-tu ?', { instant: true });
    glass(ctx, W / 2 - 80, 30, 160, 52, 5);
    text(ctx, 'Ton prénom', W / 2 - 70, 36, GOLD, 8, 700, SERIF);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(W / 2 - 70, 50, 140, 16);
    const caret = Math.floor(t / 450) % 2 ? '|' : '';
    text(ctx, (this.name || '') + caret, W / 2 - 66, 53.5, CREAM, 9, 700);
    text(ctx, this.name ? 'Entrée : valider · Effacer : corriger' : 'Tape ton prénom au clavier (Entrée seule : au hasard)', W / 2 - 70, 70, 'rgba(243,234,216,.55)', 5.4, 500);
  }
}
