// Animations d'attaques et de K.O.
// Moteur de particules physique (vitesse, gravité, frottement, rotation, lueur additive, traînées),
// chorégraphie par attaque (événements datés + émetteurs continus), mouvements des bouteilles,
// tremblement d'écran et flash d'impact. Chaque attaque reçoit un type d'animation déduit de son nom.

const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t * t * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const back = (t) => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
/** Progression 0..1 de t dans la fenêtre [a, b]. */
const win = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;

function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function rgba(hex, a) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; }
function lighten(hex, f) { return `#${rgb(hex).map((v) => Math.round(v + (255 - v) * f).toString(16).padStart(2, '0')).join('')}`; }

// ---------- Classement des attaques ----------
// La famille d'une attaque est une règle du jeu (elle compte pour la météo) : elle vit dans le cœur.
import { classifyAttack } from '../build/core/index.js';
export { classifyAttack };

const SELF_KINDS = new Set(['heal', 'buff']);
// Durée totale et instant d'impact (en secondes) de chaque chorégraphie
const TIMING = {
  slam: [0.95, 0.34], splash: [1.15, 0.62], bubbles: [1.25, 0.7], fire: [1.3, 0.55], ice: [1.25, 0.6],
  fog: [1.35, 0.7], citrus: [1.15, 0.62], cork: [1.0, 0.42], wave: [1.35, 0.72], spin: [1.15, 0.6],
  heal: [1.25, 0.2], buff: [1.1, 0.2], debuff: [1.15, 0.45], poison: [1.3, 0.45], sleep: [1.35, 0.5],
};

// ---------- Particules ----------
// Les particules sont recyclées (pool) : aucune allocation par frame pendant un combat.
const DEFAULTS = {
  x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, life: 1, age: 0,
  size: 2, size1: null, color: '#ffffff', alpha: 1, alpha1: 0, shape: 'dot', rot: 0, vr: 0,
  glow: false, trail: 0, wobble: 0, wobbleF: 6, fadeIn: 0,
  core: undefined, rind: undefined, width: undefined, squash: undefined, down: undefined,
};
const pool = [];
class Particle {
  constructor() { this.hist = []; }
  reset(o) {
    Object.assign(this, DEFAULTS, o);
    this.seed = o.seed ?? Math.random() * 10;
    this.hist.length = 0;
    return this;
  }
  step(dt) {
    this.age += dt;
    this.vx += this.ax * dt; this.vy += this.ay * dt;
    const d = Math.max(0, 1 - this.drag * dt);
    this.vx *= d; this.vy *= d;
    if (this.trail) { this.hist.push([this.x, this.y]); if (this.hist.length > this.trail) this.hist.shift(); }
    this.x += this.vx * dt + (this.wobble ? Math.cos(this.age * this.wobbleF + this.seed) * this.wobble * dt : 0);
    this.y += this.vy * dt;
    this.rot += this.vr * dt;
  }
  get k() { return clamp01(this.age / this.life); }
  get dead() { return this.age >= this.life; }
}
export function spawnParticle(o) { return (pool.pop() ?? new Particle()).reset(o); }
/** Avance les particules et retire les mortes sans réallouer le tableau (elles retournent au pool). */
export function stepParticles(parts, dt) {
  let n = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    p.step(dt);
    if (p.dead) { if (pool.length < 2048) pool.push(p); } else parts[n++] = p;
  }
  parts.length = n;
}
export function releaseParticles(parts) { for (const p of parts) if (pool.length < 2048) pool.push(p); parts.length = 0; }

// ---------- Tampons pré-rendus ----------
// Les formes à dégradé radial (points lumineux, fumée, bulles) coûtent un createRadialGradient par
// particule et par frame. On les rastérise une fois par couleur dans un petit canvas, puis drawImage.
const STAMP = 96;
const stamps = new Map();
function stamp(kind, color, core) {
  const key = `${kind}|${color}|${core ?? ''}`;
  let c = stamps.get(key);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: STAMP, height: STAMP });
  const g = c.getContext('2d'), r = STAMP / 2;
  g.translate(r, r);
  if (kind === 'dot') {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, core ?? '#ffffff'); gr.addColorStop(0.35, color); gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  } else if (kind === 'soft') {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, rgba(color, 0.9)); gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  } else if (kind === 'bubble') {
    const s = r - 3;
    const gr = g.createRadialGradient(-s * 0.3, -s * 0.3, s * 0.1, 0, 0, s);
    gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(0.75, rgba(color, 0.12)); gr.addColorStop(1, rgba(color, 0.5));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, s, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = Math.max(2, s * 0.12); g.stroke();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-s * 0.38, -s * 0.38, s * 0.22, s * 0.13, -0.7, 0, Math.PI * 2); g.fill();
  }
  stamps.set(key, c);
  return c;
}
const STAMPED = new Set(['dot', 'soft', 'bubble']);

function drawParticle(ctx, p) {
  const k = p.k;
  const size = p.size1 == null ? p.size : lerp(p.size, p.size1, k);
  let a = lerp(p.alpha, p.alpha1, k);
  if (p.fadeIn) a *= clamp01(p.age / p.fadeIn);
  if (a <= 0.003 || size <= 0.02) return;
  if (STAMPED.has(p.shape) && !p.trail) {
    // Chemin rapide : un seul drawImage, sans save/restore
    const img = stamp(p.shape, p.color, p.core);
    const r = p.shape === 'bubble' ? size * (STAMP / 2) / (STAMP / 2 - 3) : size;
    const ox = p.shape === 'bubble' ? Math.sin(p.age * 9 + p.seed) * size * 0.25 : 0;
    const prevA = ctx.globalAlpha, prevOp = ctx.globalCompositeOperation;
    ctx.globalAlpha = prevA * a;
    if (p.glow) ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(img, p.x + ox - r, p.y - r, r * 2, r * 2);
    ctx.globalAlpha = prevA; ctx.globalCompositeOperation = prevOp;
    return;
  }
  ctx.save();
  ctx.globalAlpha = a;
  if (p.glow) ctx.globalCompositeOperation = 'lighter';
  // Traînée (lignes qui s'amincissent)
  if (p.trail && p.hist.length > 1) {
    ctx.strokeStyle = p.color; ctx.lineCap = 'round';
    for (let i = 1; i < p.hist.length; i++) {
      const t = i / p.hist.length;
      ctx.globalAlpha = a * t * 0.6; ctx.lineWidth = size * t * 1.4;
      ctx.beginPath(); ctx.moveTo(p.hist[i - 1][0], p.hist[i - 1][1]); ctx.lineTo(p.hist[i][0], p.hist[i][1]); ctx.stroke();
    }
    ctx.globalAlpha = a;
  }
  ctx.translate(p.x, p.y);
  switch (p.shape) {
    case 'dot': {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
      g.addColorStop(0, p.core ?? '#ffffff'); g.addColorStop(0.35, p.color); g.addColorStop(1, rgba(p.color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'soft': { // fumée, brume, flamme douce
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
      g.addColorStop(0, rgba(p.color, 0.9)); g.addColorStop(1, rgba(p.color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'spark': { // étincelle étirée dans le sens de la vitesse
      const ang = Math.atan2(p.vy, p.vx), len = Math.min(14, Math.hypot(p.vx, p.vy) * 0.035 + 1);
      ctx.rotate(ang);
      const g = ctx.createLinearGradient(-len, 0, len * 0.3, 0);
      g.addColorStop(0, rgba(p.color, 0)); g.addColorStop(1, p.core ?? '#ffffff');
      ctx.strokeStyle = g; ctx.lineWidth = size; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len * 0.3, 0); ctx.stroke();
      break;
    }
    case 'drop': { // goutte orientée selon la trajectoire
      ctx.rotate(Math.atan2(p.vy, p.vx) - Math.PI / 2);
      const stretch = 1 + Math.min(1.6, Math.hypot(p.vx, p.vy) / 180);
      const g = ctx.createLinearGradient(-size, 0, size, 0);
      g.addColorStop(0, p.color); g.addColorStop(0.45, lighten(p.color, 0.35)); g.addColorStop(1, p.color);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, -size * 1.5 * stretch);
      ctx.bezierCurveTo(size, -size * 0.3, size, size, 0, size);
      ctx.bezierCurveTo(-size, size, -size, -size * 0.3, 0, -size * 1.5 * stretch); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.beginPath(); ctx.arc(-size * 0.3, size * 0.1, size * 0.28, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bubble': {
      ctx.translate(Math.sin(p.age * 9 + p.seed) * size * 0.25, 0);
      const g = ctx.createRadialGradient(-size * 0.3, -size * 0.3, size * 0.1, 0, 0, size);
      g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(0.75, rgba(p.color, 0.12)); g.addColorStop(1, rgba(p.color, 0.5));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = Math.max(0.4, size * 0.12); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(-size * 0.38, -size * 0.38, size * 0.22, size * 0.13, -0.7, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'shard': { // éclat de glace / de verre
      ctx.rotate(p.rot);
      const g = ctx.createLinearGradient(-size, -size, size, size);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, p.color); g.addColorStop(1, p.color);
      ctx.fillStyle = g; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = size * 0.12;
      ctx.beginPath(); ctx.moveTo(size * 1.4, 0); ctx.lineTo(0, size * 0.45); ctx.lineTo(-size * 0.8, 0); ctx.lineTo(0, -size * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case 'flake': {
      ctx.rotate(p.rot); ctx.strokeStyle = p.color; ctx.lineWidth = size * 0.18; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(-size, 0); ctx.lineTo(size, 0); ctx.stroke();
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * size * 0.55, 0); ctx.lineTo(s * size * 0.8, size * 0.25); ctx.moveTo(s * size * 0.55, 0); ctx.lineTo(s * size * 0.8, -size * 0.25); ctx.stroke(); }
      }
      break;
    }
    case 'flame': { // langue de flamme qui monte (dégradé blanc → jaune → orange)
      ctx.rotate(Math.sin(p.age * 14 + p.seed) * 0.25);
      const g = ctx.createRadialGradient(0, size * 0.3, 0, 0, 0, size * 1.2);
      g.addColorStop(0, 'rgba(255,244,200,1)'); g.addColorStop(0.25, 'rgba(255,190,60,1)'); g.addColorStop(0.6, rgba(p.color, 0.9)); g.addColorStop(1, rgba('#b8300a', 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, -size * 1.5);
      ctx.bezierCurveTo(size * 0.9, -size * 0.4, size * 0.9, size * 0.8, 0, size);
      ctx.bezierCurveTo(-size * 0.9, size * 0.8, -size * 0.9, -size * 0.4, 0, -size * 1.5); ctx.fill();
      break;
    }
    case 'ring': { // onde de choc
      ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(0.3, (1 - k) * (p.width ?? 3));
      ctx.beginPath(); ctx.ellipse(0, 0, size, size * (p.squash ?? 1), 0, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'star': { // étoile d'impact à 4 branches
      ctx.rotate(p.rot);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, p.color); g.addColorStop(1, rgba(p.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? size * 0.18 : size; const an = (i / 8) * Math.PI * 2; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'slice': { // rondelle d'agrume qui tourne
      ctx.rotate(p.rot);
      ctx.fillStyle = p.rind; ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbf4dc'; ctx.beginPath(); ctx.arc(0, 0, size * 0.88, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, size * 0.78, (i / 8) * Math.PI * 2 + 0.06, ((i + 1) / 8) * Math.PI * 2 - 0.06); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(0, 0, size * 0.12, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cork': {
      ctx.rotate(p.rot);
      const g = ctx.createLinearGradient(0, -size, 0, size);
      g.addColorStop(0, '#d8b080'); g.addColorStop(1, '#9a6a3a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-size * 1.1, -size * 0.75, size * 2.2, size * 1.5, size * 0.35); ctx.fill();
      ctx.fillStyle = 'rgba(80,50,20,.35)'; for (let i = 0; i < 5; i++) ctx.fillRect(-size * 0.8 + i * size * 0.4, -size * 0.4 + (i % 2) * size * 0.4, size * 0.15, size * 0.15);
      break;
    }
    case 'plus': {
      ctx.fillStyle = p.color; const s = size;
      ctx.beginPath(); ctx.roundRect(-s, -s * 0.32, s * 2, s * 0.64, s * 0.2); ctx.roundRect(-s * 0.32, -s, s * 0.64, s * 2, s * 0.2); ctx.fill();
      break;
    }
    case 'chevron': { // flèche ^ (p.down pour v)
      ctx.strokeStyle = p.color; ctx.lineWidth = size * 0.45; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const d = p.down ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(-size, -d * size * 0.4); ctx.lineTo(0, d * size * 0.5); ctx.lineTo(size, -d * size * 0.4); ctx.stroke();
      break;
    }
    case 'z': {
      ctx.rotate(Math.sin(p.age * 3 + p.seed) * 0.25);
      ctx.font = `800 ${size * 2}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = size * 0.3; ctx.strokeStyle = 'rgba(30,20,50,.6)'; ctx.strokeText('z', 0, 0);
      ctx.fillStyle = p.color; ctx.fillText('z', 0, 0);
      break;
    }
    case 'leafbit': {
      ctx.rotate(p.rot); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.ellipse(0, 0, size, size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default:
  }
  ctx.restore();
}

// ---------- Chorégraphie d'une attaque ----------
export class AttackFx {
  /**
   * from / to : centres de l'attaquant et de la cible ; color : couleur du liquide de l'attaquant.
   * miss : l'attaque rate (les projectiles passent à côté, pas de réaction de la cible).
   */
  constructor({ kind, from, to, color = '#e0a040', miss = false, hint = '', side = 'me' }) {
    this.kind = kind;
    this.attackerSide = side;
    this.from = from;
    this.color = color;
    this.miss = miss;
    this.hint = hint;
    this.self = SELF_KINDS.has(kind);
    // Une attaque ratée vise légèrement à côté
    this.to = miss ? { x: to.x + (to.x > from.x ? 26 : -26), y: to.y - 10 } : to;
    this.target = to;
    this.dir = Math.sign(to.x - from.x) || 1;
    [this.duration, this.impact] = TIMING[kind] ?? [1, 0.5];
    this.t = 0;
    this.parts = [];
    this.events = [];
    this.emitters = [];
    this.shakeAmp = 0;
    this.flashA = 0;
    this.flashColor = '#ffffff';
    // Repères : base (sol) et goulot de chaque bouteille
    this.fromTop = { x: from.x, y: from.y - (from.y > 100 ? 34 : 26) };
    this.toBase = { x: to.x, y: to.y + (to.y > 100 ? 38 : 30) };
    this.fromBase = { x: from.x, y: from.y + (from.y > 100 ? 38 : 30) };
    (SCRIPTS[kind] ?? SCRIPTS.slam)(this);
    if (!this.self && !this.miss && !NO_GENERIC_HIT.has(kind)) this.at(this.impact, () => this.hit(1));
  }

  get done() { return this.t >= this.duration && this.parts.length === 0; }

  // Outils de chorégraphie
  at(time, fn) { this.events.push({ time, fn, fired: false }); }
  emit(t0, t1, rate, fn) { this.emitters.push({ t0, t1, rate, fn, acc: 0 }); }
  add(o) { const p = spawnParticle(o); this.parts.push(p); return p; }
  burst(n, fn) { for (let i = 0; i < n; i++) this.add(fn(i, n)); }
  shake(a) { this.shakeAmp = Math.max(this.shakeAmp, a); }
  flash(a, color = '#ffffff') { this.flashA = Math.max(this.flashA, a); this.flashColor = color; }

  /** Impact générique : onde de choc, étoile, étincelles, tremblement. */
  hit(power = 1, color = '#fff3c0') {
    const { x, y } = this.to;
    this.shake(3.2 * power);
    this.flash(0.22 * power);
    this.add({ x, y, shape: 'star', size: 9 * power, size1: 26 * power, color, life: 0.22, alpha: 1, alpha1: 0, rot: rand(0, 1), glow: true });
    this.add({ x, y, shape: 'ring', size: 4, size1: 30 * power, color: '#ffffff', life: 0.35, alpha: 0.9, width: 3 });
    this.burst(12 * power, () => {
      const a = rand(0, Math.PI * 2), s = rand(120, 260) * power;
      return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, ay: 300, drag: 3, shape: 'spark', size: 1.3, color: '#ffd27a', life: rand(0.2, 0.4), alpha: 1, alpha1: 0, glow: true };
    });
  }

  update(dt) {
    this.t += dt;
    for (const e of this.events) if (!e.fired && this.t >= e.time) { e.fired = true; e.fn(); }
    for (const em of this.emitters) {
      if (this.t < em.t0 || this.t > em.t1) continue;
      em.acc += em.rate * dt;
      while (em.acc >= 1) { em.acc--; const o = em.fn(win(this.t, em.t0, em.t1)); if (o) this.add(o); }
    }
    stepParticles(this.parts, dt);
    this.shakeAmp *= Math.max(0, 1 - dt * 9);
    this.flashA *= Math.max(0, 1 - dt * 7);
    if (this.t > this.duration + 2) releaseParticles(this.parts); // sécurité
  }

  /** Décalage d'écran (tremblement) à appliquer à la scène. */
  shakeOffset() {
    const a = this.shakeAmp;
    return a < 0.05 ? { x: 0, y: 0 } : { x: (Math.random() - 0.5) * a * 2, y: (Math.random() - 0.5) * a * 2 };
  }

  // ---------- Mouvements des bouteilles ----------
  motionAt(time) {
    const k = clamp01(time / this.duration), d = this.dir, imp = this.impact / this.duration;
    const vx = this.target.x - this.from.x, vy = this.target.y - this.from.y;
    switch (this.kind) {
      case 'slam': {
        const wind = win(k, 0, imp * 0.45), dash = win(k, imp * 0.45, imp), ret = win(k, imp + 0.08, 0.92);
        const pull = Math.sin(wind * Math.PI * 0.5) * (1 - dash);
        const reach = ret > 0 ? 1 - easeInOut(ret) : easeIn(dash);
        return { dx: -d * 7 * pull + vx * 0.42 * reach, dy: vy * 0.42 * reach - Math.sin(reach * Math.PI) * 8, rot: d * (0.28 * reach - 0.18 * pull), sx: 1 + 0.08 * pull, sy: 1 - 0.1 * pull };
      }
      case 'splash': case 'wave': {
        const tilt = Math.sin(win(k, 0.05, 0.9) * Math.PI);
        return { dx: d * 5 * tilt, dy: -3 * tilt, rot: d * 1.05 * easeInOut(Math.min(1, tilt * 1.2)) };
      }
      case 'bubbles': {
        const fizz = 1 - win(k, 0.55, 0.75);
        return { dx: Math.sin(time * 70) * 1.4 * fizz, dy: Math.sin(time * 55) * 0.6 * fizz, sy: 1 + 0.05 * Math.sin(time * 30) * fizz };
      }
      case 'cork': {
        const press = win(k, 0, imp * 0.85), recoil = Math.sin(win(k, imp * 0.85, imp + 0.3) * Math.PI);
        return { sx: 1 + 0.08 * press * (1 - recoil), sy: 1 - 0.14 * press * (1 - recoil) + 0.06 * recoil, dx: -d * 10 * recoil + Math.sin(time * 80) * 1.2 * press * (1 - recoil), rot: -d * 0.22 * recoil };
      }
      case 'spin': {
        const s = win(k, 0.05, 0.85);
        return { rot: easeInOut(s) * Math.PI * 4 * d, dx: vx * 0.22 * Math.sin(s * Math.PI), dy: vy * 0.22 * Math.sin(s * Math.PI) - Math.sin(s * Math.PI) * 6 };
      }
      case 'fire': case 'ice': case 'citrus': {
        const h = Math.sin(win(k, 0, imp * 0.7) * Math.PI);
        return { dy: -9 * h, rot: d * 0.12 * h, sx: 1 - 0.04 * h, sy: 1 + 0.06 * h, glow: this.kind === 'fire' ? h : 0 };
      }
      case 'heal': case 'buff': {
        const hop = Math.abs(Math.sin(win(k, 0, 0.75) * Math.PI * 2)) * 6;
        const swell = Math.sin(k * Math.PI);
        return { dy: -hop, sx: 1 + 0.06 * swell, sy: 1 + 0.06 * swell, glow: swell };
      }
      case 'fog': case 'debuff': case 'poison': case 'sleep': {
        const lean = Math.sin(win(k, 0, imp) * Math.PI);
        return { dx: d * 4 * lean, rot: d * 0.1 * lean };
      }
      default: return {};
    }
  }

  /** Mouvement de l'attaquant, avec une traînée fantôme pour les déplacements rapides. */
  attackerMotion() {
    const m = this.motionAt(this.t);
    if (this.kind === 'slam' || this.kind === 'spin') {
      m.trail = [0.03, 0.06, 0.09].map((lag, i) => ({ ...this.motionAt(Math.max(0, this.t - lag)), alpha: 0.28 - i * 0.08 }));
    }
    return m;
  }

  /** Réaction de la cible : recul, flash, teinte, écrasement. */
  defenderMotion() {
    if (this.self || this.miss) return {};
    const local = this.t - this.impact;
    if (local < 0) return {};
    const fade = clamp01(1 - local / 0.5);
    const knock = easeOut(clamp01(local / 0.08)) * fade;
    const wob = Math.sin(local * 55) * 3.5 * fade;
    switch (this.kind) {
      case 'debuff': return { sy: 1 - 0.14 * fade, sx: 1 + 0.08 * fade, dy: 3 * fade, tint: 'gloom' };
      case 'sleep': return { rot: Math.sin(this.t * 4) * 0.14, dy: 2 * clamp01(local * 3) };
      case 'ice': return { dx: wob * 0.3, flash: 0.3 * fade, tint: 'ice', frost: clamp01(local * 4) * (1 - win(this.t, this.duration - 0.2, this.duration)) };
      case 'poison': return { dx: Math.sin(local * 18) * 1.5, tint: 'poison' };
      case 'fire': return { dx: this.dir * 6 * knock + wob, flash: 0.6 * Math.max(0, 1 - local / 0.12), tint: 'burn' };
      case 'fog': return { alpha: 1 - 0.45 * Math.sin(clamp01(local / 0.6) * Math.PI) };
      default: return { dx: this.dir * 7 * knock + wob, rot: this.dir * 0.12 * knock, flash: 0.75 * Math.max(0, 1 - local / 0.1), sx: 1 + 0.06 * knock, sy: 1 - 0.06 * knock };
    }
  }

  draw(ctx) {
    // Couches de fond (vague, rayons, colonne de lumière), puis particules
    BACKDROPS[this.kind]?.(this, ctx);
    for (const p of this.parts) drawParticle(ctx, p);
  }

  /** Flash plein écran (à dessiner par-dessus la scène). */
  drawFlash(ctx, w, h) {
    if (this.flashA < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(this.flashColor, this.flashA * 0.5);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  /** Point sur un arc de « a » vers « b » (h = hauteur de la cloche). */
  arcPoint(a, b, u, h) {
    return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * h };
  }
}

const NO_GENERIC_HIT = new Set(['debuff', 'poison', 'sleep', 'fog', 'wave', 'splash', 'bubbles']);

// ---------- Couches dessinées hors particules ----------
const BACKDROPS = {
  wave(fx, ctx) {
    const u = win(fx.t, 0.2, fx.impact + 0.12);
    if (u <= 0 || fx.t > fx.duration) return;
    const fade = 1 - win(fx.t, fx.impact + 0.15, fx.duration);
    const cx = lerp(fx.fromBase.x, fx.to.x, easeInOut(u));
    const by = lerp(fx.fromBase.y, fx.toBase.y, easeInOut(u)) + 2;
    const H = 48 * Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.5);
    ctx.save();
    ctx.globalAlpha = fade;
    const d = fx.dir;
    // Corps de la vague : dégradé de profondeur, crête qui s'enroule vers l'avant
    const g = ctx.createLinearGradient(0, by - H, 0, by);
    g.addColorStop(0, lighten(fx.color, 0.5)); g.addColorStop(0.4, fx.color); g.addColorStop(1, rgba(fx.color, 0.85));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - d * 60, by);
    ctx.bezierCurveTo(cx - d * 40, by - H * 0.2, cx - d * 20, by - H * 0.95, cx + d * 6, by - H);
    ctx.bezierCurveTo(cx + d * 22, by - H * 1.02, cx + d * 26, by - H * 0.6, cx + d * 16, by - H * 0.55);
    ctx.bezierCurveTo(cx + d * 22, by - H * 0.3, cx + d * 30, by - H * 0.1, cx + d * 34, by);
    ctx.closePath(); ctx.fill();
    // Écume sur la crête
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - d * 22, by - H * 0.9); ctx.bezierCurveTo(cx - d * 8, by - H * 1.02, cx + d * 18, by - H * 1.05, cx + d * 17, by - H * 0.6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(cx - d * (50 - i * 12), by - 4 - i * 6); ctx.quadraticCurveTo(cx - d * (40 - i * 12), by - 9 - i * 7, cx - d * (28 - i * 12), by - 5 - i * 6); ctx.stroke(); }
    ctx.restore();
  },
  heal(fx, ctx) {
    const a = Math.sin(clamp01(fx.t / fx.duration) * Math.PI);
    const { x } = fx.from, by = fx.fromBase.y;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, by - 90, 0, by);
    g.addColorStop(0, 'rgba(120,255,160,0)'); g.addColorStop(0.7, `rgba(120,255,160,${0.28 * a})`); g.addColorStop(1, `rgba(200,255,210,${0.45 * a})`);
    ctx.fillStyle = g; ctx.fillRect(x - 22, by - 90, 44, 90);
    ctx.restore();
  },
  buff(fx, ctx) {
    const a = Math.sin(clamp01(fx.t / fx.duration) * Math.PI);
    const { x } = fx.from, by = fx.fromBase.y;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, by - 24, 4, x, by - 24, 46);
    g.addColorStop(0, `rgba(255,190,80,${0.35 * a})`); g.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 50, by - 75, 100, 100);
    ctx.restore();
  },
  debuff(fx, ctx) {
    const u = win(fx.t, 0.05, fx.impact), fade = 1 - win(fx.t, fx.impact, fx.impact + 0.3);
    if (u <= 0 || fade <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade;
    // Rayon ondulant de l'attaquant vers la cible
    const a = fx.fromTop, b = fx.to;
    ctx.lineCap = 'round';
    for (const [w, al] of [[6, 0.15], [2.4, 0.5], [0.9, 0.9]]) {
      ctx.strokeStyle = `rgba(110,140,255,${al})`; ctx.lineWidth = w;
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) { const s = (i / 30) * u; const px = lerp(a.x, b.x, s), py = lerp(a.y, b.y, s) + Math.sin(s * 20 - fx.t * 30) * 3 * (1 - s); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
    }
    ctx.restore();
  },
};

// ---------- Les 15 chorégraphies ----------
const SCRIPTS = {
  slam(fx) {
    // Poussière soulevée au départ et à l'impact, gouttes de liquide projetées
    fx.at(0.12, () => fx.burst(6, () => ({ x: fx.fromBase.x + rand(-10, 10), y: fx.fromBase.y, vx: -fx.dir * rand(20, 60), vy: rand(-30, -10), drag: 2, shape: 'soft', size: 4, size1: 10, color: '#d8c8a8', life: 0.5, alpha: 0.5, alpha1: 0 })));
    fx.at(fx.impact, () => {
      fx.shake(5);
      fx.burst(10, () => { const a = rand(-Math.PI, 0), s = rand(80, 200); return { x: fx.to.x, y: fx.to.y, vx: Math.cos(a) * s + fx.dir * 60, vy: Math.sin(a) * s, ay: 520, drag: 0.5, shape: 'drop', size: rand(1.2, 2.2), color: fx.color, life: rand(0.5, 0.8), alpha: 1, alpha1: 0.6 }; });
      fx.burst(5, () => ({ x: fx.toBase.x + rand(-14, 14), y: fx.toBase.y - 2, vx: rand(-40, 40), vy: rand(-20, -5), drag: 2.5, shape: 'soft', size: 5, size1: 13, color: '#d8c8a8', life: 0.6, alpha: 0.45, alpha1: 0 }));
    });
  },
  splash(fx) {
    // Jet continu qui sort du goulot en cloche jusqu'à la cible
    const T = fx.impact - 0.3;
    fx.emit(0.3, fx.impact, 70, () => {
      const s = fx.fromTop, e = fx.to;
      const flight = T * 0.9, vx = (e.x - s.x) / flight + rand(-12, 12), g = 380;
      const vy = (e.y - s.y - 0.5 * g * flight * flight) / flight + rand(-10, 10);
      return { x: s.x + fx.dir * 6, y: s.y, vx, vy, ay: g, shape: 'drop', size: rand(1.4, 2.4), color: fx.color, life: flight + 0.05, alpha: 1, alpha1: 0.9 };
    });
    fx.at(fx.impact, () => {
      if (fx.miss) return;
      fx.shake(2.5); fx.flash(0.15);
      fx.burst(22, () => { const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), s = rand(70, 190); return { x: fx.to.x, y: fx.to.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ay: 560, shape: 'drop', size: rand(1, 2.2), color: fx.color, life: rand(0.45, 0.75), alpha: 1, alpha1: 0.4 }; });
      fx.add({ x: fx.toBase.x, y: fx.toBase.y, shape: 'ring', size: 6, size1: 34, squash: 0.28, color: lighten(fx.color, 0.4), life: 0.55, alpha: 0.9, width: 2.5 });
      fx.add({ x: fx.toBase.x, y: fx.toBase.y, shape: 'ring', size: 3, size1: 20, squash: 0.28, color: '#ffffff', life: 0.45, alpha: 0.7, width: 1.5 });
    });
  },
  bubbles(fx) {
    fx.emit(0.1, fx.impact, 45, () => {
      const s = fx.fromTop;
      const dx = fx.to.x - s.x, dy = fx.to.y - s.y, T = rand(0.35, 0.55);
      return { x: s.x + rand(-4, 4), y: s.y, vx: dx / T, vy: dy / T + rand(-30, 30), wobble: 60, wobbleF: rand(6, 11), shape: 'bubble', size: rand(1.5, 2.5), size1: rand(3.5, 5.5), color: lighten(fx.color, 0.3), life: T, alpha: 0.95, alpha1: 0.9 };
    });
    fx.at(fx.impact, () => {
      if (fx.miss) return;
      fx.shake(2.2);
      // Les bulles éclatent : petites gerbes et anneaux
      fx.burst(14, () => { const a = rand(0, Math.PI * 2), r = rand(0, 18); return { x: fx.to.x + Math.cos(a) * r, y: fx.to.y + Math.sin(a) * r, shape: 'ring', size: 1, size1: rand(5, 9), color: '#ffffff', life: rand(0.2, 0.35), alpha: 0.95, width: 1.2 }; });
      fx.burst(16, () => { const a = rand(0, Math.PI * 2), s = rand(40, 120); return { x: fx.to.x, y: fx.to.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, drag: 2, ay: 80, shape: 'bubble', size: rand(0.8, 1.6), size1: 0.2, color: '#ffffff', life: rand(0.4, 0.7), alpha: 1, alpha1: 0.2 }; });
      fx.burst(6, () => ({ x: fx.to.x + rand(-12, 12), y: fx.to.y + rand(-12, 12), shape: 'soft', size: 6, size1: 14, color: '#f6f2e8', life: 0.6, alpha: 0.55, alpha1: 0 }));
    });
  },
  fire(fx) {
    // Boule de feu : noyau lumineux, flammes et braises en traînée
    const T0 = 0.22, T1 = fx.impact;
    fx.emit(T0, T1, 120, (u) => {
      const p = fx.arcPoint(fx.fromTop, fx.to, easeIn(u), 16);
      return { x: p.x + rand(-2, 2), y: p.y + rand(-2, 2), vx: rand(-20, 20), vy: rand(-60, -20), shape: 'flame', size: rand(3, 5.5), size1: 1, color: '#ff6a1a', life: rand(0.18, 0.35), alpha: 0.95, alpha1: 0 };
    });
    fx.emit(T0, T1, 30, (u) => {
      const p = fx.arcPoint(fx.fromTop, fx.to, easeIn(u), 16);
      return { x: p.x, y: p.y, shape: 'dot', size: 7, size1: 3, color: '#ffb030', life: 0.08, alpha: 1, alpha1: 0.6, glow: true };
    });
    fx.at(fx.impact, () => {
      fx.shake(4.5); fx.flash(0.35, '#ffd890');
      fx.add({ x: fx.to.x, y: fx.to.y, shape: 'dot', size: 18, size1: 44, color: '#ff8a20', core: '#fff6d0', life: 0.35, alpha: 1, alpha1: 0, glow: true });
      fx.burst(20, () => { const a = rand(0, Math.PI * 2), s = rand(20, 90); return { x: fx.to.x + Math.cos(a) * 6, y: fx.to.y + Math.sin(a) * 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, drag: 2.5, ay: -40, shape: 'flame', size: rand(4, 8), size1: 1, color: '#ff5a10', life: rand(0.4, 0.7), alpha: 1, alpha1: 0 }; });
    });
    // Flammes résiduelles, braises puis fumée
    fx.emit(fx.impact, fx.impact + 0.45, 40, () => ({ x: fx.toBase.x + rand(-14, 14), y: fx.toBase.y - rand(4, 20), vy: rand(-70, -40), vx: rand(-10, 10), shape: 'flame', size: rand(3, 5), size1: 0.5, color: '#ff6a1a', life: rand(0.3, 0.5), alpha: 0.9, alpha1: 0 }));
    fx.emit(fx.impact, fx.impact + 0.5, 30, () => ({ x: fx.to.x + rand(-16, 16), y: fx.to.y + rand(-6, 20), vx: rand(-30, 30), vy: rand(-110, -50), ay: 40, shape: 'spark', size: 0.9, color: '#ffc040', life: rand(0.4, 0.8), alpha: 1, alpha1: 0, glow: true }));
    fx.emit(fx.impact + 0.2, fx.duration - 0.1, 14, () => ({ x: fx.to.x + rand(-10, 10), y: fx.to.y - rand(10, 25), vx: rand(-8, 8), vy: rand(-30, -18), shape: 'soft', size: 5, size1: 15, color: '#5a5048', life: 0.6, alpha: 0.35, alpha1: 0 }));
  },
  ice(fx) {
    // Brume givrée au départ, éclats de glace en rafale, cristaux au sol
    fx.emit(0.05, 0.3, 30, () => ({ x: fx.fromTop.x + rand(-8, 8), y: fx.fromTop.y + rand(-4, 6), vx: fx.dir * rand(10, 40), vy: rand(-15, 5), shape: 'soft', size: 3, size1: 9, color: '#cfeaff', life: 0.5, alpha: 0.6, alpha1: 0 }));
    for (let i = 0; i < 7; i++) {
      fx.at(0.25 + i * 0.045, () => {
        const s = fx.fromTop, e = { x: fx.to.x + rand(-8, 8), y: fx.to.y + rand(-10, 10) };
        const T = fx.impact - (0.25 + i * 0.045) + 0.02;
        fx.add({ x: s.x, y: s.y, vx: (e.x - s.x) / T, vy: (e.y - s.y) / T, shape: 'shard', size: rand(3, 4.5), rot: Math.atan2(e.y - s.y, e.x - s.x), color: '#9fdcff', life: T, alpha: 1, alpha1: 1, trail: 6 });
      });
    }
    fx.at(fx.impact, () => {
      if (fx.miss) return;
      fx.shake(3.5); fx.flash(0.3, '#d0f0ff');
      fx.add({ x: fx.to.x, y: fx.to.y, shape: 'dot', size: 14, size1: 34, color: '#a8e0ff', core: '#ffffff', life: 0.3, alpha: 0.9, alpha1: 0, glow: true });
      fx.burst(14, () => { const a = rand(0, Math.PI * 2), s = rand(60, 160); return { x: fx.to.x, y: fx.to.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ay: 300, drag: 1.5, shape: 'shard', size: rand(1.5, 2.8), rot: a, vr: rand(-10, 10), color: '#c8ecff', life: rand(0.5, 0.8), alpha: 1, alpha1: 0 }; });
      fx.add({ x: fx.toBase.x, y: fx.toBase.y, shape: 'ring', size: 5, size1: 30, squash: 0.3, color: '#dff4ff', life: 0.6, alpha: 0.9, width: 3 });
      fx.burst(10, () => ({ x: fx.to.x + rand(-26, 26), y: fx.to.y + rand(-30, 20), vx: rand(-10, 10), vy: rand(8, 22), vr: rand(-2, 2), shape: 'flake', size: rand(1.6, 2.6), color: '#ffffff', life: rand(0.7, 1), alpha: 0.95, alpha1: 0, fadeIn: 0.1 }));
    });
  },
  fog(fx) {
    const anis = /anis|louche|pastis|jône/.test(fx.hint);
    const col = anis ? '#d8c88a' : '#a8aab0';
    fx.emit(0.05, fx.impact + 0.25, 40, (u) => {
      const s = fx.fromTop, e = fx.to, T = rand(0.45, 0.7);
      return { x: s.x + rand(-6, 6), y: s.y + rand(-4, 4), vx: (e.x - s.x) / T + rand(-20, 20), vy: (e.y - s.y) / T + rand(-20, 20), drag: 1.2, wobble: 30, wobbleF: 3, shape: 'soft', size: rand(5, 7), size1: rand(16, 24), color: col, life: T + 0.25, alpha: 0.75, alpha1: 0, fadeIn: 0.08 };
    });
    fx.emit(fx.impact, fx.duration - 0.2, 18, () => ({ x: fx.to.x + rand(-22, 22), y: fx.to.y + rand(-22, 18), vx: rand(-10, 10), vy: rand(-8, 4), shape: 'soft', size: 12, size1: 24, color: col, life: 0.6, alpha: 0.65, alpha1: 0, fadeIn: 0.15 }));
  },
  citrus(fx) {
    const kinds = [['#3a8a2a', '#c8e88a'], ['#e0b010', '#f8e46a'], ['#e07a10', '#fbbf5a']];
    for (let i = 0; i < 3; i++) {
      const t0 = 0.18 + i * 0.09, T = fx.impact - t0 + 0.04;
      fx.at(t0, () => {
        const s = fx.fromTop, e = { x: fx.to.x + (i - 1) * 6, y: fx.to.y + (i - 1) * 8 };
        const g = 260, vx = (e.x - s.x) / T, vy = (e.y - s.y - 0.5 * g * T * T) / T;
        const [rind, flesh] = kinds[i % 3];
        fx.add({ x: s.x, y: s.y, vx, vy, ay: g, shape: 'slice', rind, color: flesh, size: 5.5, rot: 0, vr: fx.dir * 14, life: T, alpha: 1, alpha1: 1, trail: 6 }); // traînée de jus
      });
    }
    fx.at(fx.impact, () => {
      if (fx.miss) return;
      fx.shake(2.8);
      fx.burst(26, () => { const a = rand(0, Math.PI * 2), s = rand(60, 200); return { x: fx.to.x, y: fx.to.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, ay: 420, shape: 'drop', size: rand(1, 1.9), color: '#f2dc40', life: rand(0.4, 0.7), alpha: 1, alpha1: 0.3 }; });
      fx.burst(6, () => ({ x: fx.to.x + rand(-16, 16), y: fx.to.y + rand(-18, 14), shape: 'star', size: 2, size1: 6, rot: rand(0, 1), color: '#fff6a0', life: 0.35, alpha: 1, alpha1: 0, glow: true })); // « ça pique »
    });
  },
  cork(fx) {
    // Pression : la mousse s'échappe du goulot, puis POP
    fx.emit(0.05, fx.impact - 0.02, 50, () => ({ x: fx.fromTop.x + rand(-2, 2), y: fx.fromTop.y, vx: rand(-15, 15), vy: rand(-40, -10), shape: 'bubble', size: rand(0.6, 1.2), size1: 0.2, color: '#ffffff', life: 0.3, alpha: 0.9, alpha1: 0 }));
    const launch = fx.impact - 0.14;
    fx.at(launch, () => {
      fx.shake(3); fx.flash(0.2);
      const s = fx.fromTop, e = fx.to, T = 0.14;
      fx.add({ x: s.x, y: s.y, vx: (e.x - s.x) / T, vy: (e.y - s.y) / T, shape: 'cork', size: 3.2, rot: 0, vr: fx.dir * 30, life: T, alpha: 1, alpha1: 1, trail: 8, color: 'rgba(255,255,255,.8)' });
      fx.add({ x: s.x, y: s.y - 2, shape: 'ring', size: 2, size1: 14, color: '#ffffff', life: 0.25, alpha: 1, width: 2 });
      fx.burst(16, () => { const a = -Math.PI / 2 + rand(-0.9, 0.9) + fx.dir * 0.4, sp = rand(60, 160); return { x: s.x, y: s.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, ay: 260, drag: 1.5, shape: 'bubble', size: rand(1, 2.2), size1: 0.5, color: '#fffaf0', life: rand(0.4, 0.7), alpha: 1, alpha1: 0 }; });
    });
    fx.at(fx.impact, () => {
      if (fx.miss) return;
      fx.shake(5);
      // Le bouchon rebondit sur la cible
      fx.add({ x: fx.to.x, y: fx.to.y, vx: -fx.dir * 90, vy: -140, ay: 520, shape: 'cork', size: 3.2, rot: 0, vr: -fx.dir * 18, life: 0.6, alpha: 1, alpha1: 0.6 });
    });
  },
  wave(fx) {
    // Embruns sur la crête pendant la course, puis gerbe en s'écrasant
    fx.emit(0.25, fx.impact, 50, (u) => {
      const cx = lerp(fx.fromBase.x, fx.to.x, easeInOut(u)), by = lerp(fx.fromBase.y, fx.toBase.y, easeInOut(u));
      return { x: cx + fx.dir * rand(0, 16), y: by - rand(30, 46), vx: fx.dir * rand(40, 100), vy: rand(-80, -20), ay: 400, shape: 'drop', size: rand(0.8, 1.6), color: lighten(fx.color, 0.4), life: rand(0.3, 0.5), alpha: 0.95, alpha1: 0.3 };
    });
    fx.at(fx.impact, () => {
      if (fx.miss) return;
      fx.shake(6); fx.flash(0.2, '#d8ecff');
      fx.burst(34, () => { const a = rand(-Math.PI, 0), s = rand(80, 240); return { x: fx.to.x + rand(-10, 10), y: fx.to.y + rand(0, 16), vx: Math.cos(a) * s, vy: Math.sin(a) * s, ay: 560, shape: 'drop', size: rand(1.2, 2.6), color: fx.color, life: rand(0.5, 0.9), alpha: 1, alpha1: 0.3 }; });
      fx.burst(8, () => ({ x: fx.to.x + rand(-20, 20), y: fx.toBase.y - rand(0, 20), vx: rand(-30, 30), vy: rand(-30, -10), shape: 'soft', size: 6, size1: 16, color: '#f2f8ff', life: 0.6, alpha: 0.7, alpha1: 0 }));
      fx.add({ x: fx.toBase.x, y: fx.toBase.y, shape: 'ring', size: 8, size1: 44, squash: 0.28, color: '#ffffff', life: 0.6, alpha: 0.8, width: 3 });
    });
  },
  spin(fx) {
    // Lignes de vitesse en spirale autour de l'attaquant, puis tourbillon qui frappe la cible
    fx.emit(0.05, fx.impact, 60, (u) => {
      const a = rand(0, Math.PI * 2), r = rand(16, 26);
      const c = fx.from;
      return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.7, vx: -Math.sin(a) * 220 * fx.dir, vy: Math.cos(a) * 150 * fx.dir, drag: 4, shape: 'spark', size: 1, color: lighten(fx.color, 0.4), core: '#ffffff', life: 0.18, alpha: 0.9, alpha1: 0, glow: true };
    });
    fx.at(fx.impact, () => {
      if (fx.miss) return;
      fx.shake(4);
      fx.burst(24, (i, n) => { const a = (i / n) * Math.PI * 2, s = rand(90, 180); return { x: fx.to.x + Math.cos(a) * 6, y: fx.to.y + Math.sin(a) * 6, vx: Math.cos(a + 1.3) * s, vy: Math.sin(a + 1.3) * s * 0.7, drag: 3, shape: 'drop', size: rand(1, 1.8), color: fx.color, life: rand(0.35, 0.55), alpha: 1, alpha1: 0 }; });
      for (let r = 0; r < 3; r++) fx.add({ x: fx.to.x, y: fx.to.y, shape: 'ring', size: 4 + r * 4, size1: 26 + r * 8, squash: 0.55, color: lighten(fx.color, 0.5), life: 0.35 + r * 0.08, alpha: 0.8, width: 2 });
    });
  },
  heal(fx) {
    const c = fx.from, by = fx.fromBase.y;
    fx.at(0.1, () => { fx.add({ x: c.x, y: by, shape: 'ring', size: 6, size1: 32, squash: 0.3, color: '#9aff9a', life: 0.7, alpha: 0.9, width: 2.5 }); });
    fx.emit(0.1, 0.9, 26, () => ({ x: c.x + rand(-20, 20), y: by - rand(0, 18), vy: rand(-55, -30), wobble: 14, shape: rand(0, 1) > 0.5 ? 'plus' : 'dot', size: rand(1.8, 2.8), size1: 0.6, color: rand(0, 1) > 0.5 ? '#6af07a' : '#c8ffd0', core: '#ffffff', life: rand(0.6, 0.9), alpha: 1, alpha1: 0, glow: true, fadeIn: 0.1 }));
    fx.at(0.75, () => fx.burst(10, () => { const a = rand(0, Math.PI * 2); return { x: c.x, y: c.y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, drag: 3, shape: 'star', size: 2.5, size1: 0.5, rot: a, color: '#d8ffd8', life: 0.5, alpha: 1, alpha1: 0, glow: true }; }));
  },
  buff(fx) {
    const c = fx.from, by = fx.fromBase.y;
    fx.emit(0.05, 0.85, 34, () => ({ x: c.x + rand(-18, 18), y: by - rand(0, 10), vy: rand(-90, -60), shape: 'flame', size: rand(2.5, 4), size1: 0.5, color: '#ffa020', life: rand(0.4, 0.6), alpha: 0.75, alpha1: 0 }));
    for (let i = 0; i < 3; i++) fx.at(0.15 + i * 0.18, () => fx.add({ x: c.x, y: by - 6 - i * 4, vy: -70, shape: 'chevron', size: 6, color: '#ffc04a', life: 0.55, alpha: 1, alpha1: 0 }));
    fx.at(0.65, () => { fx.flash(0.15, '#ffd890'); fx.add({ x: c.x, y: c.y, shape: 'ring', size: 8, size1: 40, color: '#ffd27a', life: 0.4, alpha: 0.9, width: 3 }); });
  },
  debuff(fx) {
    fx.at(fx.impact, () => {
      if (fx.miss) return;
      fx.shake(1.5);
      for (let i = 0; i < 3; i++) fx.at(fx.impact + 0.06 + i * 0.12, () => fx.add({ x: fx.to.x + (i - 1) * 12, y: fx.to.y - 22, vy: 55, shape: 'chevron', down: true, size: 5, color: '#6a8aff', life: 0.55, alpha: 1, alpha1: 0 }));
      fx.burst(14, () => ({ x: fx.to.x + rand(-18, 18), y: fx.to.y + rand(-24, 10), vy: rand(25, 60), shape: 'soft', size: 3, size1: 1, color: '#3a3a8a', life: 0.7, alpha: 0.6, alpha1: 0 }));
    });
  },
  poison(fx) {
    // Bulles toxiques qui éclosent autour de la cible, gouttes qui suintent, spirale de nausée
    fx.emit(fx.impact - 0.15, fx.duration - 0.25, 34, () => ({ x: fx.to.x + rand(-20, 20), y: fx.toBase.y - rand(0, 12), vy: rand(-55, -25), wobble: 20, shape: 'bubble', size: rand(1.2, 2.2), size1: rand(3, 4.5), color: rand(0, 1) > 0.4 ? '#a050d0' : '#7ac850', life: rand(0.5, 0.9), alpha: 0.95, alpha1: 0 }));
    fx.emit(fx.impact, fx.duration - 0.3, 8, () => ({ x: fx.to.x + rand(-12, 12), y: fx.to.y - 20, vy: 10, ay: 140, shape: 'drop', size: 1.6, color: '#8a40c0', life: 0.6, alpha: 0.9, alpha1: 0.2 }));
    fx.at(fx.impact, () => { fx.add({ x: fx.to.x, y: fx.to.y, shape: 'soft', size: 10, size1: 30, color: '#7a3aa0', life: 0.7, alpha: 0.5, alpha1: 0 }); });
  },
  sleep(fx) {
    // Ondes douces vers la cible, puis « z » qui montent en se balançant
    for (let i = 0; i < 3; i++) fx.at(0.05 + i * 0.12, () => {
      const s = fx.fromTop, e = fx.to, T = fx.impact - 0.05 - i * 0.12;
      fx.add({ x: s.x, y: s.y, vx: (e.x - s.x) / T, vy: (e.y - s.y) / T, shape: 'ring', size: 3, size1: 10, color: '#b8a0ff', life: T, alpha: 0.8, alpha1: 0.3, width: 2 });
    });
    fx.at(fx.impact, () => {
      if (fx.miss) return;
      for (let i = 0; i < 4; i++) fx.at(fx.impact + i * 0.16, () => fx.add({ x: fx.to.x + 10, y: fx.to.y - 18, vx: 22, vy: -45, wobble: 30, wobbleF: 4, shape: 'z', size: 3 + i * 0.8, color: '#e8e0ff', life: 0.75, alpha: 1, alpha1: 0, fadeIn: 0.1 }));
      fx.burst(8, () => ({ x: fx.to.x + rand(-14, 14), y: fx.to.y + rand(-16, 10), shape: 'dot', size: 2, size1: 0.5, color: '#c8b8ff', life: 0.6, alpha: 0.9, alpha1: 0, glow: true }));
    });
  },
};

// ---------- K.O. d'une bouteille ----------
/**
 * Animation de K.O. : la bouteille vacille, se fêle, bascule et tombe sur le flanc,
 * son liquide se répand en flaque, des éclats de verre jaillissent, puis tout s'estompe.
 * Les verres à cocktail se renversent et se brisent.
 */
export class FaintFx {
  constructor({ x, baseY, h, color = '#e0a040', glass = false, dir = 1 }) {
    this.x = x; this.baseY = baseY; this.h = h; this.color = color; this.glass = glass;
    this.dir = dir; // côté de la chute
    this.t = 0;
    this.duration = 1.7;
    this.fall = 0.9; // instant où la bouteille touche le sol
    this.parts = [];
    this.landed = false;
    this.shakeAmp = 0;
    this.cracks = Array.from({ length: 5 }, () => ({ x: rand(-0.35, 0.35), y: rand(0.15, 0.7), segs: Array.from({ length: 4 }, () => [rand(-0.12, 0.12), rand(-0.12, 0.12)]) }));
  }
  get done() { return this.t >= this.duration; }
  update(dt) {
    this.t += dt;
    if (!this.landed && this.t >= this.fall) {
      this.landed = true;
      this.shakeAmp = 4;
      const gx = this.x + this.dir * this.h * 0.45, gy = this.baseY - 4;
      for (let i = 0; i < 18; i++) { const a = rand(-Math.PI, 0), s = rand(60, 170); this.parts.push(spawnParticle({ x: gx, y: gy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ay: 500, drag: 1, shape: 'shard', size: rand(1.4, 2.6), rot: a, vr: rand(-12, 12), color: this.glass ? '#e8f4ff' : '#cfe0d8', life: rand(0.5, 0.9), alpha: 1, alpha1: 0 })); }
      for (let i = 0; i < 16; i++) { const a = rand(-Math.PI * 0.9, -Math.PI * 0.1), s = rand(50, 140); this.parts.push(spawnParticle({ x: gx, y: gy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, ay: 520, shape: 'drop', size: rand(1.1, 2), color: this.color, life: rand(0.4, 0.7), alpha: 1, alpha1: 0.4 })); }
      this.parts.push(spawnParticle({ x: gx, y: this.baseY, shape: 'ring', size: 4, size1: 30, squash: 0.28, color: '#ffffff', life: 0.45, alpha: 0.8, width: 2 }));
    }
    stepParticles(this.parts, dt);
    this.shakeAmp *= Math.max(0, 1 - dt * 9);
  }
  shakeOffset() { const a = this.shakeAmp; return a < 0.05 ? { x: 0, y: 0 } : { x: (Math.random() - 0.5) * a * 2, y: (Math.random() - 0.5) * a * 2 }; }
  /** Transformation du sprite : vacillement, bascule autour du coin de la base, fondu. */
  pose() {
    const t = this.t;
    const wobble = t < 0.35 ? Math.sin(t * 38) * 0.08 * (1 - t / 0.35) : 0;
    const tip = easeIn(win(t, 0.35, this.fall)) * (Math.PI / 2 - 0.08);
    const settle = this.landed ? Math.sin(win(t, this.fall, this.fall + 0.25) * Math.PI) * 0.06 : 0;
    const alpha = 1 - win(t, 1.15, this.duration);
    return { rot: this.dir * (tip - settle) + wobble, alpha, flash: t < 0.12 ? 1 - t / 0.12 : 0, grey: win(t, this.fall, 1.4), crack: win(t, 0.15, 0.4) };
  }
  /** Flaque sous la bouteille (à dessiner avant le sprite). */
  drawUnder(ctx) {
    const u = win(this.t, this.fall - 0.05, this.fall + 0.6);
    if (u <= 0) return;
    const a = 0.85 * (1 - win(this.t, 1.3, this.duration));
    const cx = this.x + this.dir * this.h * 0.55, rx = this.h * (0.25 + 0.55 * easeOut(u)), ry = rx * 0.22;
    ctx.save();
    const g = ctx.createRadialGradient(cx, this.baseY, 1, cx, this.baseY, rx);
    g.addColorStop(0, rgba(lighten(this.color, 0.15), a)); g.addColorStop(0.8, rgba(this.color, a * 0.85)); g.addColorStop(1, rgba(this.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, this.baseY, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.35 * a})`;
    ctx.beginPath(); ctx.ellipse(cx - rx * 0.3, this.baseY - ry * 0.3, rx * 0.25, ry * 0.25, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  /** Fêlures blanches par-dessus le sprite (repère local : centre en bas, hauteur h). */
  drawCracks(ctx, k) {
    if (k <= 0) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(0.5, this.h * 0.01); ctx.lineJoin = 'round';
    for (const c of this.cracks) {
      let x = this.x + c.x * this.h * 0.4, y = this.baseY - c.y * this.h;
      ctx.beginPath(); ctx.moveTo(x, y);
      const n = Math.ceil(c.segs.length * k);
      for (let i = 0; i < n; i++) { x += c.segs[i][0] * this.h; y += c.segs[i][1] * this.h; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
  }
  drawParticles(ctx) { for (const p of this.parts) drawParticle(ctx, p); }
}

// ---------- Ambiance des cocktails en combat ----------
/**
 * Particules d'ambiance légères autour des bouteilles au repos, selon leur profil :
 * bulles qui s'échappent du goulot (Bulles & Soif), givre et éclats de froid (Sec & Frappe),
 * volutes de fumée de tourbe (Fût & Tourbe), brume anisée (Sucre & Anis), gouttes qui perlent (Terroir & Raisin).
 * Quelques particules par seconde : coût négligeable.
 */
const AMBIENT = {
  bulles_soif: { rate: 4, make: (s, col) => ({ x: s.x + rand(-2.5, 2.5), y: s.top + 2, vy: rand(-34, -20), wobble: 14, wobbleF: rand(5, 9), shape: 'bubble', size: rand(0.7, 1.5), color: lighten(col, 0.4), life: rand(1, 1.8), alpha: 0.85, alpha1: 0, fadeIn: 0.15 }) },
  sec_frappe: { rate: 3, make: (s) => (Math.random() < 0.55
    ? { x: s.x + rand(-s.h * 0.35, s.h * 0.35), y: s.top + rand(-6, s.h * 0.5), vy: rand(6, 14), vx: rand(-4, 4), vr: rand(-2, 2), rot: rand(0, 3), shape: 'flake', size: rand(1, 1.8), color: '#e4f6ff', life: rand(1.2, 2), alpha: 0.8, alpha1: 0, fadeIn: 0.3 }
    : { x: s.x + rand(-s.h * 0.22, s.h * 0.22), y: s.top + rand(s.h * 0.15, s.h * 0.85), shape: 'star', size: 0.5, size1: rand(2.5, 4), rot: rand(0, 1), color: '#cfeeff', life: 0.35, alpha: 1, alpha1: 0, glow: true }) },
  fut_tourbe: { rate: 2.2, make: (s) => ({ x: s.x + rand(-1.5, 1.5), y: s.top - 1, vy: rand(-16, -9), vx: rand(-3, 3), wobble: 8, wobbleF: 2, shape: 'soft', size: rand(1.5, 2.5), size1: rand(6, 9), color: '#8a7a6c', life: rand(1.6, 2.4), alpha: 0.28, alpha1: 0, fadeIn: 0.4 }) },
  sucre_anis: { rate: 1.6, make: (s) => ({ x: s.x + rand(-s.h * 0.4, s.h * 0.4), y: s.base - rand(2, s.h * 0.5), vx: rand(-6, 6), vy: rand(-5, -1), shape: 'soft', size: rand(3, 5), size1: rand(8, 12), color: '#e8e4b8', life: rand(1.8, 2.6), alpha: 0.16, alpha1: 0, fadeIn: 0.6 }) },
  terroir_raisin: { rate: 0.7, make: (s, col) => ({ x: s.x + (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 2), y: s.top + 2, vy: 4, ay: 140, drag: 0.5, shape: 'drop', size: rand(0.8, 1.2), color: col, life: rand(0.7, 1), alpha: 0.9, alpha1: 0.5, fadeIn: 0.2 }) },
};

export class AmbientFx {
  constructor() { this.parts = []; this.acc = new Map(); }
  /** sources : [{ key, profileId, color, x, top, base, h }] — une par bouteille visible et au repos. */
  update(dt, sources) {
    for (const s of sources) {
      const def = AMBIENT[s.profileId];
      if (!def) continue;
      let a = (this.acc.get(s.key) ?? Math.random()) + def.rate * dt;
      while (a >= 1) { a--; this.parts.push(spawnParticle(def.make(s, s.color))); }
      this.acc.set(s.key, a);
    }
    stepParticles(this.parts, dt);
  }
  draw(ctx) { for (const p of this.parts) drawParticle(ctx, p); }
}
