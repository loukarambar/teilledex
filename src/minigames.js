// Mini-jeux de comptoir et de fête foraine : on y joue avec de l'eau, des verres et des bouchons,
// jamais en buvant. Chaque jeu a ses trois paliers (bronze, argent, or) qui donnent des objets la
// première fois qu'on les atteint, plus une petite prime une fois par jour et par jeu.
import { DB } from './data.js';
import { input } from './input.js';
import { W, H, C, box, glass, text, wrap, SERIF, GOLD, CREAM } from './ui.js';
import { backdrop, footer, drawItemIcon } from './menus.js';
import { sfx } from './sfx.js';
import { bump, todayKey, rewardLabel } from './goals.js';

const INK = C.text, MUTED = C.muted, ACCENT = C.gold;
const TIER_NAMES = ['Bronze', 'Argent', 'Or'];
const TIER_COLORS = ['#b87333', '#a8acb4', '#e0b030'];
const TIER_REWARDS = [
  [{ item: 'panier', qty: 3 }],
  [{ item: 'super_caddie', qty: 2 }],
  [{ item: 'hyper_caddie', qty: 1 }, { item: 'chariot_dore', qty: 1 }],
];
const DAILY_PRIZE = ['citron', 'menthe', 'sucre', 'glace_pilee', 'grenadine', 'citron_vert', 'eau_gazeuse'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------- Petits outils de dessin ----------
function bigText(ctx, str, x, y, size, color, align = 'center') {
  ctx.save();
  ctx.font = `800 ${size}px Inter, system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(1.5, size / 6); ctx.strokeStyle = 'rgba(20,12,14,.85)'; ctx.lineJoin = 'round';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
  ctx.restore();
}

function hud(ctx, title, score, extra = '') {
  glass(ctx, 4, 4, W - 8, 16, 3);
  text(ctx, title, 10, 8, GOLD, 7, 700, SERIF);
  ctx.save(); ctx.textAlign = 'right';
  text(ctx, `${extra}${extra ? '   ' : ''}Score ${score}`, W - 10, 8.5, CREAM, 6.8, 700);
  ctx.restore();
}

/** Arrière-plan de bar : mur lambrissé, étagère floue, comptoir. */
function barScene(ctx, counterY = 196) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3a2a26'); g.addColorStop(1, '#1e1416');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,214,140,.06)';
  for (let i = 0; i < 9; i++) ctx.fillRect(i * 38 + 6, 24, 1.2, counterY - 30);
  // Étagère et bouteilles floues au fond
  ctx.fillStyle = '#2a1c18'; ctx.fillRect(0, 60, W, 4);
  const cols = ['#5a7a3a', '#8a2a28', '#d8a22a', '#2a4a7a', '#a8d8e8', '#5a3018'];
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = cols[i % cols.length] + '88';
    ctx.beginPath(); ctx.roundRect(8 + i * 14.4, 38, 8, 22, 2); ctx.fill();
    ctx.fillRect(10.5 + i * 14.4, 32, 3, 7);
  }
  const lamp = ctx.createRadialGradient(W / 2, 20, 10, W / 2, 20, 220);
  lamp.addColorStop(0, 'rgba(255,214,140,.16)'); lamp.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = lamp; ctx.fillRect(0, 0, W, H);
  // Comptoir verni
  const c = ctx.createLinearGradient(0, counterY, 0, H);
  c.addColorStop(0, '#8a5a34'); c.addColorStop(0.08, '#6a4024'); c.addColorStop(1, '#3a2214');
  ctx.fillStyle = c; ctx.fillRect(0, counterY, W, H - counterY);
  ctx.fillStyle = 'rgba(255,230,190,.25)'; ctx.fillRect(0, counterY, W, 1);
}

/** Fond de fête foraine : ciel du soir, guirlande d'ampoules, toile rayée. */
function fairScene(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a2050'); g.addColorStop(0.6, '#6a3a5a'); g.addColorStop(1, '#3a2030');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#c0281e' : '#efe6d4'; ctx.fillRect(i * 40, 22, 40, 18); }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 40, W, 3);
  for (let i = 0; i < 17; i++) {
    const on = Math.floor(t / 300 + i) % 3 !== 0;
    ctx.fillStyle = on ? ['#ffd76a', '#ff6a6a', '#7ad0ff'][i % 3] : '#5a4a4a';
    ctx.beginPath(); ctx.arc(10 + i * 18.8, 16 + Math.sin(i * 0.9) * 2, 2, 0, Math.PI * 2); ctx.fill();
  }
}

function gauge(ctx, x, y, w, h, k, zones = null) {
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 2); ctx.fill();
  if (zones) for (const [a, b, col] of zones) { ctx.fillStyle = col; ctx.fillRect(x + 1 + a * (w - 2), y + 1, (b - a) * (w - 2), h - 2); }
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#5ab05a'); g.addColorStop(0.6, '#f0c43a'); g.addColorStop(1, '#e8402a');
  ctx.fillStyle = g; ctx.fillRect(x + 1, y + 1, (w - 2) * clamp(k, 0, 1), h - 2);
  ctx.strokeStyle = 'rgba(226,190,114,.7)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.roundRect(x, y, w, h, 2); ctx.stroke();
}

/** Petite bouteille d'eau en plastique (bottle flip). */
function waterBottle(ctx, x, y, angle, fill, slosh = 0) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  const w = 13, h = 34;
  ctx.fillStyle = 'rgba(200,230,245,.35)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 3); ctx.fill();
  // Eau
  ctx.save(); ctx.beginPath(); ctx.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 2.5); ctx.clip();
  ctx.rotate(-angle); // la surface reste horizontale
  ctx.fillStyle = 'rgba(70,150,220,.8)';
  const lvl = h / 2 - fill * (h - 2);
  ctx.beginPath(); ctx.moveTo(-30, 30); ctx.lineTo(-30, lvl + slosh); ctx.lineTo(30, lvl - slosh); ctx.lineTo(30, 30); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(230,245,255,.8)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 3); ctx.stroke();
  ctx.fillStyle = '#e8f4fa'; ctx.fillRect(-w / 2 + 1, -2, w - 2, 7); // étiquette
  ctx.fillStyle = '#2a7ac0'; ctx.fillRect(-w / 2 + 1, 0, w - 2, 1.5);
  ctx.fillStyle = '#2a7ac0'; ctx.beginPath(); ctx.roundRect(-3, -h / 2 - 4, 6, 5, 1); ctx.fill(); // bouchon
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-w / 2 + 2, -h / 2 + 3, 1.2, h - 8);
  ctx.restore();
}

function drinkGlass(ctx, x, bottom, w, h, layers = [], foamTop = 0) {
  // layers : [{ from, to, color }] en fraction de la hauteur
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x - w / 2, bottom - h); ctx.lineTo(x - w / 2 + 3, bottom); ctx.lineTo(x + w / 2 - 3, bottom); ctx.lineTo(x + w / 2, bottom - h); ctx.closePath();
  ctx.fillStyle = 'rgba(220,240,250,.12)'; ctx.fill();
  ctx.save(); ctx.clip();
  for (const l of layers) { ctx.fillStyle = l.color; ctx.fillRect(x - w / 2, bottom - l.to * h, w, (l.to - l.from) * h + 0.5); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(235,248,255,.85)'; ctx.lineWidth = 0.9; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - w / 2 + 3, bottom - h + 4, 1.4, h - 10);
  ctx.restore();
}

// =====================================================================
// Les jeux. Chaque jeu : update(dt), draw(ctx, t), score, over.
// =====================================================================

/** 1. Bottle flip : charger, lâcher, et retomber debout (ou sur le bouchon !). */
class BottleFlip {
  constructor() { this.score = 0; this.throws = 8; this.streak = 0; this.newThrow(); this.msg = null; }
  newThrow() {
    this.state = 'charge'; this.power = 0; this.dir = 1; this.angle = 0; this.y = 0; this.vy = 0;
    this.fill = rnd(0.12, 0.85);
    this.tol = 0.22 + 0.5 * (1 - clamp(Math.abs(this.fill - 0.3) / 0.55, 0, 1));
    this.slosh = 0;
  }
  update(dt) {
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    if (this.state === 'charge') {
      if (input.isHeld('ok')) {
        this.holding = true;
        this.power += this.dir * dt / 1.1;
        if (this.power >= 1) { this.power = 1; this.dir = -1; } else if (this.power <= 0) { this.power = 0; this.dir = 1; }
      } else if (this.holding) {
        this.holding = false;
        this.state = 'fly'; sfx('swing');
        this.vy = -(200 + this.power * 170); this.omega = 3 + this.power * 11;
        this.total = 0;
      }
    } else if (this.state === 'fly') {
      this.vy += 900 * dt; this.y += this.vy * dt;
      const d = this.omega * dt; this.angle += d; this.total += d;
      this.slosh = Math.sin(this.total * 3) * 3;
      if (this.y >= 0 && this.vy > 0) this.land();
    } else if (this.state === 'land') {
      this.t += dt;
      const k = clamp(this.t / 0.35, 0, 1);
      this.angle = this.from + (this.to - this.from) * (1 - (1 - k) ** 3) + (this.ok ? Math.sin(this.t * 30) * 0.08 * (1 - k) : 0);
      this.slosh *= 0.9;
      if (this.t > 1.1) { this.throws--; if (this.throws <= 0) this.over = true; else this.newThrow(); }
    }
  }
  land() {
    this.y = 0; this.state = 'land'; this.t = 0;
    const r = ((this.total % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const up = Math.min(r, Math.PI * 2 - r), cap = Math.abs(r - Math.PI);
    this.from = this.angle % (Math.PI * 2);
    if (cap < 0.14) {
      this.ok = true; this.streak++; this.to = this.from > 0 ? Math.PI : -Math.PI;
      const pts = 60 * this.streak; this.score += pts; sfx('medal');
      this.msg = { str: `Sur le bouchon ! +${pts}`, color: '#ffd76a', t: 1.2 };
    } else if (up < this.tol) {
      this.ok = true; this.streak++; this.to = this.from > Math.PI ? Math.PI * 2 : 0;
      const pts = 15 * this.streak; this.score += pts; sfx('caught');
      this.msg = { str: this.streak > 1 ? `Debout ! ×${this.streak}  +${pts}` : `Debout ! +${pts}`, color: '#9be09b', t: 1.2 };
    } else {
      this.ok = false; this.streak = 0; this.to = this.from + (this.from % (Math.PI * 2) < Math.PI ? Math.PI / 2 : -Math.PI / 2) * 0.98;
      sfx('miss'); this.msg = { str: 'Raté...', color: '#ff8a7a', t: 1 };
    }
  }
  draw(ctx, t) {
    barScene(ctx, 196);
    hud(ctx, 'Bottle flip', this.score, `Lancers ${this.throws}`);
    const bx = 160, by = 196 - 17 + this.y;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(bx, 197, 12 - Math.min(8, -this.y / 20), 2, 0, 0, Math.PI * 2); ctx.fill();
    const lying = this.state === 'land' && !this.ok ? Math.abs(Math.sin(this.angle)) * 10 : 0;
    waterBottle(ctx, bx, by + lying, this.angle, this.fill, this.slosh);
    glass(ctx, 8, 150, 92, 40, 3);
    text(ctx, `Eau : ${Math.round(this.fill * 100)} %`, 14, 155, CREAM, 6.5, 700);
    text(ctx, this.fill > 0.2 && this.fill < 0.45 ? 'Remplissage idéal !' : this.fill > 0.6 ? 'Trop pleine : difficile' : 'Un peu vide', 14, 164, C.text2, 5.6, 600);
    if (this.streak > 1) text(ctx, `Série ×${this.streak}`, 14, 174, '#ffd76a', 6.5, 800);
    if (this.state === 'charge') {
      gauge(ctx, 110, 216, 100, 9, this.power);
      text(ctx, this.holding ? 'Lâche au bon moment !' : 'Maintiens Entrée pour élancer', 110, 206, CREAM, 6, 600);
    }
    if (this.msg) bigText(ctx, this.msg.str, 160, 80, 14, this.msg.color);
  }
}

/** 2. La glissade : faire glisser un verre d'eau le long du comptoir jusqu'au client. */
class CounterSlide {
  constructor() { this.score = 0; this.round = 0; this.rounds = 5; this.next(); }
  next() {
    this.round++; this.state = 'aim'; this.t = rnd(0, 2); this.x = 30; this.v = 0; this.msg = null;
    this.target = rnd(205, 278);
    this.sticky = Math.random() < 0.7 ? { x: rnd(90, 180), w: rnd(18, 34) } : null;
  }
  get power() { return 0.5 - 0.5 * Math.cos(this.t * Math.PI / 0.8); }
  update(dt) {
    if (this.state === 'aim') {
      this.t += dt;
      if (input.wasPressed('ok')) { this.state = 'slide'; this.v = 80 + this.power * 260; sfx('swing'); }
    } else if (this.state === 'slide') {
      const a = this.sticky && this.x > this.sticky.x && this.x < this.sticky.x + this.sticky.w ? 520 : 220;
      this.v = Math.max(0, this.v - a * dt); this.x += this.v * dt;
      if (this.x > 304) { this.state = 'fall'; this.t = 0; sfx('faint'); this.msg = { str: 'Plouf ! Le verre tombe.', color: '#ff8a7a' }; }
      else if (this.v <= 0) {
        const d = Math.abs(this.x - this.target);
        const pts = d < 6 ? 100 : d < 14 ? 50 : d < 26 ? 20 : 0;
        this.score += pts; this.state = 'done'; this.t = 0;
        sfx(pts >= 100 ? 'medal' : pts ? 'ok' : 'deny');
        this.msg = { str: pts >= 100 ? 'Pile devant le client ! +100' : pts ? `+${pts}` : 'Trop loin du client', color: pts >= 100 ? '#ffd76a' : pts ? '#9be09b' : '#ff8a7a' };
      }
    } else {
      this.t += dt;
      if (this.state === 'fall') this.x += 60 * dt;
      if (this.t > 1.2) { if (this.round >= this.rounds) this.over = true; else this.next(); }
    }
  }
  draw(ctx) {
    barScene(ctx, 150);
    hud(ctx, 'La glissade du comptoir', this.score, `Verre ${this.round}/${this.rounds}`);
    // Sous-bocks du client : zones de points
    const cy = 152;
    for (const [w, col] of [[26, 'rgba(90,176,90,.25)'], [14, 'rgba(240,196,58,.45)'], [6, 'rgba(232,64,42,.6)']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(this.target, cy + 2, w, 3, 0, 0, Math.PI * 2); ctx.fill(); }
    // Le client
    ctx.fillStyle = '#4a3a5a'; ctx.beginPath(); ctx.roundRect(this.target - 10, 92, 20, 40, 6); ctx.fill();
    ctx.fillStyle = '#e8b994'; ctx.beginPath(); ctx.arc(this.target, 84, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(this.target, 80, 9, Math.PI, 0); ctx.fill();
    if (this.sticky) { ctx.fillStyle = 'rgba(200,140,40,.45)'; ctx.beginPath(); ctx.ellipse(this.sticky.x + this.sticky.w / 2, cy + 2, this.sticky.w / 2, 2.5, 0, 0, Math.PI * 2); ctx.fill(); text(ctx, 'collant', this.sticky.x + this.sticky.w / 2 - 9, cy + 7, 'rgba(255,214,140,.6)', 5, 600); }
    const fy = this.state === 'fall' ? cy + this.t * this.t * 300 : cy;
    drinkGlass(ctx, this.x, fy, 12, 18, [{ from: 0, to: 0.7, color: 'rgba(120,190,230,.6)' }]);
    if (this.state === 'aim') {
      gauge(ctx, 20, 214, 140, 9, this.power);
      text(ctx, 'Entrée : lancer le verre (la jauge monte et descend)', 20, 203, CREAM, 6, 600);
    }
    if (this.msg) bigText(ctx, this.msg.str, 160, 60, 12, this.msg.color);
  }
}

/** 3. Verser au trait : remplir un pousse-café couche par couche, pile sur les traits. */
const LAYER_SETS = [
  { name: 'Pousse-café des Landes', layers: [['Grenadine', '#c0182a'], ['Sirop de menthe', '#22a050'], ['Crème', '#f2ead8']] },
  { name: 'Soleil de Gascogne', layers: [['Grenadine', '#c0182a'], ['Jus d\'orange', '#f08a20'], ['Jus d\'ananas', '#f2d860']] },
  { name: 'Drapeau du comptoir', layers: [['Sirop de violette', '#5a3a8a'], ['Lait de coco', '#f4f0e8'], ['Sirop de fraise', '#e04a5a']] },
  { name: 'Lagune glacée', layers: [['Sirop de curaçao', '#2a7ac0'], ['Limonade', '#e8f0e0'], ['Citron vert', '#9ad050']] },
];
class LayerPour {
  constructor() { this.score = 0; this.cocktails = 3; this.done = 0; this.newGlass(); }
  newGlass() {
    this.set = pick(LAYER_SETS);
    let lv = 0;
    this.targets = this.set.layers.map((_, i) => (lv = clamp(lv + rnd(0.22, 0.32), 0, 0.9 - (2 - i) * 0.05)));
    this.layers = []; this.i = 0; this.level = 0; this.rate = 0.18; this.state = 'pour'; this.msg = null; this.t = 0;
  }
  update(dt) {
    if (this.msg) this.msg.t -= dt;
    if (this.state === 'next') { this.t += dt; if (this.t > 1.3) { this.done++; if (this.done >= this.cocktails) this.over = true; else this.newGlass(); } return; }
    const pouring = input.isHeld('ok');
    if (pouring) {
      this.holding = true;
      this.rate = Math.min(0.42, this.rate + dt * 0.25);
      const from = this.level;
      this.level += this.rate * dt;
      const cur = this.layers[this.i] ?? (this.layers[this.i] = { from, to: from, color: this.set.layers[this.i][1] });
      cur.to = this.level;
      if (this.t % 0.12 < dt) sfx('text');
      this.t += dt;
      if (this.level > 1) { this.level = 1; cur.to = 1; this.state = 'next'; this.t = 0; sfx('deny'); this.msg = { str: 'Ça déborde !', color: '#ff8a7a', t: 1.2 }; }
    } else if (this.holding) {
      this.holding = false; this.rate = 0.18;
      const err = Math.abs(this.level - this.targets[this.i]);
      const pts = Math.max(0, Math.round(100 - err * 1100));
      this.score += pts;
      sfx(pts >= 85 ? 'medal' : pts > 30 ? 'ok' : 'miss');
      this.msg = { str: pts >= 85 ? `Parfait ! +${pts}` : `+${pts}`, color: pts >= 85 ? '#ffd76a' : pts > 30 ? '#9be09b' : '#ff8a7a', t: 1 };
      this.i++;
      if (this.i >= this.targets.length) { this.state = 'next'; this.t = 0; }
    }
  }
  draw(ctx, t) {
    barScene(ctx, 206);
    hud(ctx, 'Verser au trait', this.score, `Cocktail ${Math.min(this.done + 1, this.cocktails)}/${this.cocktails}`);
    const gx = 160, gb = 204, gh = 130, gw = 54;
    drinkGlass(ctx, gx, gb, gw, gh, this.layers);
    // Traits à atteindre
    this.targets.forEach((tg, i) => {
      const y = gb - tg * gh;
      const cur = i === this.i && this.state === 'pour';
      ctx.strokeStyle = cur ? '#ffd76a' : 'rgba(255,255,255,.35)'; ctx.lineWidth = cur ? 1 : 0.6;
      ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.moveTo(gx - gw / 2 - 8, y); ctx.lineTo(gx + gw / 2 + 8, y); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, this.set.layers[i][0], gx + gw / 2 + 12, y - 4, cur ? '#ffd76a' : 'rgba(243,234,216,.5)', 6, 700);
    });
    // Bouteille qui verse
    if (this.state === 'pour') {
      const col = this.set.layers[this.i][1];
      const tilt = this.holding ? 1 : 0.4;
      ctx.save(); ctx.translate(gx + 22, 52); ctx.rotate(-2.2 * tilt);
      ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-6, -10, 12, 26, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(-4, -8, 2, 20);
      ctx.fillStyle = col; ctx.fillRect(-2.5, -18, 5, 9);
      ctx.restore();
      if (this.holding) { ctx.fillStyle = col; ctx.fillRect(gx + 8 + Math.sin(t / 40), 60, 2.2, gb - this.level * gh - 60); }
    }
    glass(ctx, 8, 60, 92, 30, 3);
    text(ctx, this.set.name, 14, 65, GOLD, 6.5, 700);
    text(ctx, 'Maintiens Entrée pour verser,', 14, 75, CREAM, 5.6, 500);
    text(ctx, 'lâche pile sur le trait doré.', 14, 82, CREAM, 5.6, 500);
    if (this.msg && this.msg.t > 0) bigText(ctx, this.msg.str, 70, 120, 12, this.msg.color);
  }
}

/** 4. Chamboule-tout : viser deux fois (horizontal puis vertical) et faire tomber la pyramide de canettes. */
class KnockDown {
  constructor() { this.score = 0; this.round = 0; this.rounds = 3; this.nextRound(); }
  nextRound() {
    this.round++; this.balls = 3; this.cans = [];
    const base = 196, w = 15, h = 20, x0 = 215;
    const rows = [[0, 1, 2], [0.5, 1.5], [1]];
    rows.forEach((row, r) => row.forEach((c) => this.cans.push({ x: x0 + c * (w + 1), y: base - (r + 1) * h, w, h, vx: 0, vy: 0, rot: 0, vr: 0, down: false, moving: false, color: pick(['#c0281e', '#2a7ac0', '#e0b030', '#2a9a5a']) })));
    this.state = 'aimX'; this.t = rnd(0, 3); this.msg = null;
  }
  update(dt) {
    this.t += dt;
    if (this.msg) this.msg.t -= dt;
    if (this.state === 'aimX') { this.ax = 200 + Math.sin(this.t * 2.6) * 60; if (input.wasPressed('ok')) { this.state = 'aimY'; this.t = 0; sfx('ok'); } }
    else if (this.state === 'aimY') { this.ay = 150 + Math.sin(this.t * 3.1) * 50; if (input.wasPressed('ok')) { this.state = 'throw'; this.t = 0; this.balls--; sfx('throw'); } }
    else if (this.state === 'throw') {
      const k = clamp(this.t / 0.4, 0, 1);
      this.bx = 40 + (this.ax - 40) * k; this.by = 200 + (this.ay - 200) * k - Math.sin(k * Math.PI) * 40;
      if (k >= 1) {
        let hit = 0;
        for (const c of this.cans) if (!c.down && this.ax > c.x - 4 && this.ax < c.x + c.w + 4 && this.ay > c.y - 4 && this.ay < c.y + c.h + 4) { this.knock(c, 1); hit++; }
        sfx(hit ? 'hit' : 'miss');
        this.state = 'settle'; this.t = 0;
      }
    } else if (this.state === 'settle') {
      if (this.t > 1.2) {
        const left = this.cans.filter((c) => !c.down).length;
        if (!left) { const bonus = 50 + this.balls * 25; this.score += bonus; this.msg = { str: `Tout est tombé ! +${bonus}`, color: '#ffd76a', t: 1.5 }; sfx('medal'); this.state = 'end'; this.t = 0; }
        else if (!this.balls) { this.state = 'end'; this.t = 0; }
        else { this.state = 'aimX'; this.t = rnd(0, 3); }
      }
    } else if (this.state === 'end' && this.t > 1.6) { if (this.round >= this.rounds) this.over = true; else this.nextRound(); }
    // Physique des canettes
    for (const c of this.cans) {
      if (!c.moving) continue;
      c.vy += 600 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      if (c.y > 240) c.moving = false;
    }
    // Une canette sans appui tombe
    for (const c of this.cans) {
      if (c.down) continue;
      const onShelf = Math.abs(c.y + c.h - 196) < 1;
      const support = this.cans.some((o) => o !== c && !o.down && Math.abs(o.y - (c.y + c.h)) < 1 && o.x < c.x + c.w - 3 && o.x + o.w > c.x + 3);
      if (!onShelf && !support) this.knock(c, 0.4);
    }
  }
  knock(c, force) {
    c.down = true; c.moving = true; c.vx = rnd(60, 160) * force + 20; c.vy = -rnd(80, 200) * force; c.vr = rnd(-12, 12);
    this.score += 15;
  }
  draw(ctx, t) {
    fairScene(ctx, t);
    hud(ctx, 'Chamboule-tout', this.score, `Manche ${this.round}/${this.rounds}   Balles ${this.balls}`);
    ctx.fillStyle = '#6a4024'; ctx.fillRect(196, 196, 90, 6); ctx.fillStyle = '#3a2214'; ctx.fillRect(206, 202, 8, 40); ctx.fillRect(268, 202, 8, 40);
    for (const c of this.cans) {
      ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.rotate(c.rot);
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.roundRect(-c.w / 2, -c.h / 2, c.w, c.h, 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(-c.w / 2, -2, c.w, 4);
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(-c.w / 2 + 2, -c.h / 2 + 1, 2, c.h - 2);
      ctx.restore();
    }
    if (this.state === 'aimX' || this.state === 'aimY') {
      const x = this.ax, y = this.state === 'aimY' ? this.ay : 150;
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1;
      if (this.state === 'aimX') { ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x, 50); ctx.lineTo(x, 200); ctx.stroke(); ctx.setLineDash([]); }
      else { ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9); ctx.stroke(); }
      text(ctx, this.state === 'aimX' ? 'Entrée : fixe la visée horizontale' : 'Entrée : fixe la hauteur et lance !', 12, 220, CREAM, 6.2, 600);
    }
    if (this.state === 'throw') { ctx.fillStyle = '#efe6d4'; ctx.beginPath(); ctx.arc(this.bx, this.by, 4.5, 0, Math.PI * 2); ctx.fill(); }
    if (this.msg && this.msg.t > 0) bigText(ctx, this.msg.str, 160, 70, 12, this.msg.color);
  }
}

/** 5. Lancer d'anneaux sur les goulots : viser, puis doser la distance. */
class RingToss {
  constructor() {
    this.score = 0; this.rings = 8; this.state = 'aim'; this.t = rnd(0, 3); this.msg = null; this.placed = [];
    this.bottles = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const s = 0.65 + r * 0.17;
      this.bottles.push({ x: 160 + (c - 1.5) * 44 * s, y: 100 + r * 34, s, pts: [50, 30, 15][r], color: pick(['#5a7a3a', '#8a2a28', '#2a4a7a', '#7a5a2a']) });
    }
  }
  update(dt) {
    this.t += dt;
    if (this.msg) this.msg.t -= dt;
    if (this.state === 'aim') { this.ax = 160 + Math.sin(this.t * 1.9) * 90; if (input.wasPressed('ok')) { this.state = 'power'; this.pw = 0; this.pdir = 1; sfx('ok'); } }
    else if (this.state === 'power') {
      if (input.isHeld('ok') || this.pw === 0) {
        this.pw += this.pdir * dt / 1.2; if (this.pw >= 1) { this.pw = 1; this.pdir = -1; } else if (this.pw <= 0.001 && this.pdir < 0) { this.pw = 0.001; this.pdir = 1; }
        this.started = this.started || input.isHeld('ok');
      }
      if (this.started && !input.isHeld('ok')) { this.started = false; this.state = 'fly'; this.t = 0; this.ty = 200 - this.pw * 120; this.rings--; sfx('throw'); }
    } else if (this.state === 'fly') {
      const k = clamp(this.t / 0.6, 0, 1);
      this.rx = this.ax; this.ry = 225 + (this.ty - 225) * k - Math.sin(k * Math.PI) * 50; this.rs = 1 - k * 0.3;
      if (k >= 1) {
        const hit = this.bottles.find((b) => Math.abs(b.x - this.ax) < 6 * b.s && Math.abs(b.y - 22 * b.s - this.ty) < 7 * b.s);
        if (hit) { this.score += hit.pts; this.placed.push(hit); sfx('caught'); this.msg = { str: `Sur le goulot ! +${hit.pts}`, color: '#ffd76a', t: 1 }; }
        else { sfx('miss'); this.msg = { str: 'À côté...', color: '#ff8a7a', t: 0.8 }; }
        this.state = 'wait'; this.t = 0;
      }
    } else if (this.state === 'wait' && this.t > 0.9) {
      if (this.rings <= 0) this.over = true; else { this.state = 'aim'; this.t = rnd(0, 3); }
    }
  }
  draw(ctx, t) {
    fairScene(ctx, t);
    hud(ctx, 'Lancer d\'anneaux', this.score, `Anneaux ${this.rings}`);
    ctx.fillStyle = '#5a3a26'; ctx.beginPath(); ctx.moveTo(40, 190); ctx.lineTo(280, 190); ctx.lineTo(250, 70); ctx.lineTo(70, 70); ctx.fill();
    for (const b of this.bottles) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.s, b.s);
      ctx.fillStyle = b.color; ctx.beginPath(); ctx.roundRect(-6, -14, 12, 16, 3); ctx.fill(); ctx.fillRect(-2, -24, 4, 11);
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(-4, -12, 1.5, 12);
      if (this.placed.includes(b)) { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -15, 7, 2.4, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
      if (b.s < 0.7) text(ctx, '50', b.x - 4, b.y + 3, 'rgba(255,214,106,.6)', 5, 700);
    }
    if (this.state === 'aim' || this.state === 'power') {
      ctx.strokeStyle = '#ffd76a'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(this.ax, 70); ctx.lineTo(this.ax, 205); ctx.stroke(); ctx.setLineDash([]);
      if (this.state === 'power') {
        const y = 200 - this.pw * 120;
        ctx.strokeStyle = 'rgba(255,214,106,.8)'; ctx.beginPath(); ctx.ellipse(this.ax, y, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
        gauge(ctx, 296, 70, 10, 130, 0); ctx.fillStyle = '#ffd76a'; ctx.fillRect(297, 199 - this.pw * 128, 8, this.pw * 128);
      }
      text(ctx, this.state === 'aim' ? 'Entrée : choisir la colonne' : 'Maintiens Entrée pour la distance, lâche pour lancer', 12, 222, CREAM, 6, 600);
    }
    if (this.state === 'fly') { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(this.rx, this.ry, 9 * this.rs, 3.4 * this.rs, 0, 0, Math.PI * 2); ctx.stroke(); }
    if (this.msg && this.msg.t > 0) bigText(ctx, this.msg.str, 160, 56, 12, this.msg.color);
  }
}

/** 6. Shaker en rythme : les flèches tombent, on frappe au bon moment. */
const LANES = ['left', 'down', 'up', 'right'];
const LANE_X = [112, 142, 172, 202];
const ARROW_ROT = { left: Math.PI, down: Math.PI / 2, up: -Math.PI / 2, right: 0 };
class ShakerRhythm {
  constructor() {
    this.score = 0; this.combo = 0; this.best = 0; this.t = -1.5; this.notes = []; this.fx = [];
    const beat = 0.5;
    for (let b = 0; b < 64; b++) {
      const time = b * beat;
      if (b % 8 === 7) continue;
      this.notes.push({ time, lane: Math.floor(Math.random() * 4) });
      if (b > 16 && Math.random() < 0.25) this.notes.push({ time: time + beat / 2, lane: Math.floor(Math.random() * 4) });
    }
    this.end = 64 * beat + 1.5;
  }
  y(n) { return 190 - (n.time - this.t) * 120; }
  update(dt) {
    this.t += dt;
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < 0.6);
    LANES.forEach((lane, li) => {
      if (!input.wasPressed(lane)) return;
      const cand = this.notes.filter((n) => n.lane === li && !n.done).sort((a, b) => Math.abs(this.y(a) - 190) - Math.abs(this.y(b) - 190))[0];
      const d = cand ? Math.abs(this.y(cand) - 190) : 99;
      if (d > 18) { this.combo = 0; sfx('deny'); return; }
      cand.done = true;
      const [label, pts, col] = d < 6 ? ['Parfait', 100, '#ffd76a'] : d < 12 ? ['Bien', 50, '#9be09b'] : ['Ok', 20, '#9ad0ff'];
      this.combo++; this.best = Math.max(this.best, this.combo);
      this.score += Math.round(pts * (1 + Math.min(this.combo, 40) / 20));
      this.fx.push({ label, col, lane: li, t: 0 }); this.shake = 0.15;
      sfx(d < 6 ? 'chain' : 'text');
    });
    for (const n of this.notes) if (!n.done && this.y(n) > 210) { n.done = true; n.miss = true; this.combo = 0; }
    this.shake = Math.max(0, (this.shake ?? 0) - dt);
    if (this.t > this.end) this.over = true;
  }
  draw(ctx, t) {
    barScene(ctx, 214);
    hud(ctx, 'Shaker en rythme', this.score, `Combo ${this.combo}`);
    glass(ctx, 96, 24, 122, 190, 4);
    LANE_X.forEach((x, i) => {
      ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fillRect(x - 12, 26, 24, 186);
      arrow(ctx, x, 190, LANES[i], 'rgba(255,255,255,.35)', true);
    });
    for (const n of this.notes) {
      if (n.done) continue;
      const y = this.y(n); if (y < 22 || y > 214) continue;
      arrow(ctx, LANE_X[n.lane], y, LANES[n.lane], ['#e8402a', '#2a9ae0', '#5ac05a', '#f0c43a'][n.lane]);
    }
    for (const f of this.fx) bigText(ctx, f.label, LANE_X[f.lane], 172 - f.t * 30, 7, f.col);
    // Shaker qui secoue en rythme
    const sk = Math.sin(t / 60) * (this.shake > 0 ? 6 : 0.8);
    ctx.save(); ctx.translate(266, 120 + sk); ctx.rotate(sk * 0.05);
    const g = ctx.createLinearGradient(-12, 0, 12, 0); g.addColorStop(0, '#8a8e96'); g.addColorStop(0.5, '#eef0f4'); g.addColorStop(1, '#7a7e86');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-12, -24); ctx.lineTo(12, -24); ctx.lineTo(9, 26); ctx.lineTo(-9, 26); ctx.fill();
    ctx.beginPath(); ctx.roundRect(-9, -40, 18, 16, 4); ctx.fill();
    ctx.restore();
    text(ctx, 'Flèches au moment où', 236, 160, CREAM, 5.6, 500);
    text(ctx, 'elles touchent la ligne', 236, 168, CREAM, 5.6, 500);
    if (this.t < 0) bigText(ctx, 'Prêt ?', 157, 110, 16, '#ffd76a');
  }
}
function arrow(ctx, x, y, dir, color, hollow = false) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ARROW_ROT[dir]);
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(0, -8); ctx.lineTo(0, -3.5); ctx.lineTo(-8, -3.5); ctx.lineTo(-8, 3.5); ctx.lineTo(0, 3.5); ctx.lineTo(0, 8); ctx.closePath();
  if (hollow) { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke(); } else { ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 0.6; ctx.stroke(); }
  ctx.restore();
}

/** 7. Mémoire du barman : retenir l'ordre des ingrédients et le refaire. */
const MEMO = [
  { dir: 'up', item: 'citron', name: 'Citron' }, { dir: 'right', item: 'menthe', name: 'Menthe' },
  { dir: 'down', item: 'sucre', name: 'Sucre' }, { dir: 'left', item: 'glacon', name: 'Glaçon' },
];
const MEMO_POS = { up: [160, 80], right: [215, 130], down: [160, 180], left: [105, 130] };
class BarMemory {
  constructor() { this.score = 0; this.seq = []; this.round = 0; this.nextRound(); }
  nextRound() {
    this.round++;
    while (this.seq.length < this.round + 2) this.seq.push(Math.floor(Math.random() * 4));
    this.state = 'show'; this.t = -0.6; this.input = 0; this.lit = null;
  }
  update(dt) {
    this.t += dt;
    if (this.state === 'show') {
      const i = Math.floor(this.t / 0.62);
      const inStep = this.t - i * 0.62;
      this.lit = this.t >= 0 && i < this.seq.length && inStep < 0.45 ? this.seq[i] : null;
      if (this.lit !== null && this.lastLit !== `${i}`) { this.lastLit = `${i}`; sfx('move'); }
      if (this.t >= 0 && i >= this.seq.length) { this.state = 'input'; this.lit = null; this.lastLit = null; }
    } else if (this.state === 'input') {
      if (this.flash) { this.flash.t -= dt; if (this.flash.t <= 0) this.flash = null; }
      MEMO.forEach((m, k) => {
        if (!input.wasPressed(m.dir)) return;
        this.flash = { k, t: 0.2 };
        if (k === this.seq[this.input]) {
          this.input++; sfx('ok');
          if (this.input >= this.seq.length) { this.score += this.seq.length * 10; sfx('caught'); this.state = 'good'; this.t = 0; }
        } else { sfx('lose'); this.state = 'fail'; this.t = 0; }
      });
    } else if (this.state === 'good' && this.t > 0.8) this.nextRound();
    else if (this.state === 'fail' && this.t > 1.4) this.over = true;
  }
  draw(ctx) {
    barScene(ctx, 214);
    hud(ctx, 'Mémoire du barman', this.score, `Recette de ${this.seq.length} ingrédients`);
    MEMO.forEach((m, k) => {
      const [x, y] = MEMO_POS[m.dir];
      const on = this.lit === k || this.flash?.k === k;
      ctx.fillStyle = on ? 'rgba(255,214,106,.5)' : 'rgba(0,0,0,.35)';
      ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = on ? '#ffd76a' : 'rgba(226,190,114,.4)'; ctx.lineWidth = on ? 1.5 : 0.7; ctx.stroke();
      drawItemIcon(ctx, DB.items[m.item], x, y - 2, on ? 24 : 20);
      arrow(ctx, x + (m.dir === 'left' ? -30 : m.dir === 'right' ? 30 : 0), y + (m.dir === 'up' ? -30 : m.dir === 'down' ? 30 : 0), m.dir, 'rgba(243,234,216,.5)');
      text(ctx, m.name, x - 12, y + 12, CREAM, 5.4, 700);
    });
    const msg = { show: 'Regarde bien la recette...', input: `À toi ! (${this.input}/${this.seq.length})`, good: 'Recette réussie !', fail: 'Mauvais ingrédient !' }[this.state];
    text(ctx, msg, 12, 222, this.state === 'fail' ? '#ff8a7a' : this.state === 'good' ? '#9be09b' : CREAM, 7, 700);
  }
}

/** 8. Tir aux bouchons : viser les sachets de la Team Tisane, épargner les bouteilles. */
class CorkGallery {
  constructor() {
    this.score = 0; this.time = 35; this.cx = 160; this.cy = 130; this.cool = 0; this.items = []; this.fx = [];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) this.items.push(this.makeItem(r, i * 56 + rnd(0, 20)));
  }
  makeItem(row, x) {
    const k = Math.random();
    return { row, x, kind: k < 0.08 ? 'gold' : k < 0.66 ? 'sachet' : 'bottle', hit: 0 };
  }
  update(dt) {
    this.time -= dt; if (this.time <= 0) { this.over = true; return; }
    const sp = 150;
    if (input.isHeld('left')) this.cx -= sp * dt; if (input.isHeld('right')) this.cx += sp * dt;
    if (input.isHeld('up')) this.cy -= sp * dt; if (input.isHeld('down')) this.cy += sp * dt;
    this.cx = clamp(this.cx, 10, 310); this.cy = clamp(this.cy, 50, 210);
    this.cool -= dt;
    for (const it of this.items) {
      const speed = [38, -55, 75][it.row] * (1 + (35 - this.time) / 60);
      it.x += speed * dt;
      if (it.x > 340) { Object.assign(it, this.makeItem(it.row, -20)); }
      if (it.x < -20) { Object.assign(it, this.makeItem(it.row, 340)); }
      if (it.hit) it.hit += dt;
      if (it.hit > 0.5) Object.assign(it, this.makeItem(it.row, it.row === 1 ? 340 : -20));
    }
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < 0.7);
    if (input.wasPressed('ok') && this.cool <= 0) {
      this.cool = 0.32; sfx('swing');
      const target = this.items.find((it) => !it.hit && Math.abs(it.x - this.cx) < 10 && Math.abs(this.rowY(it.row) - 9 - this.cy) < 12);
      if (target) {
        target.hit = 0.001;
        const pts = target.kind === 'gold' ? 40 : target.kind === 'sachet' ? 10 : -15;
        this.score = Math.max(0, this.score + pts);
        sfx(pts > 0 ? (pts > 20 ? 'medal' : 'hit') : 'deny');
        this.fx.push({ x: this.cx, y: this.cy, str: pts > 0 ? `+${pts}` : `${pts}`, col: pts > 20 ? '#ffd76a' : pts > 0 ? '#9be09b' : '#ff8a7a', t: 0 });
      } else this.fx.push({ x: this.cx, y: this.cy, str: '·', col: CREAM, t: 0.4 });
    }
  }
  rowY(r) { return [92, 142, 192][r]; }
  draw(ctx, t) {
    fairScene(ctx, t);
    hud(ctx, 'Tir aux bouchons', this.score, `Temps ${Math.ceil(this.time)} s`);
    for (let r = 0; r < 3; r++) { ctx.fillStyle = '#6a4024'; ctx.fillRect(0, this.rowY(r), W, 5); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(0, this.rowY(r) + 5, W, 2); }
    for (const it of this.items) {
      const y = this.rowY(it.row);
      ctx.save(); ctx.translate(it.x, y);
      if (it.hit) { ctx.rotate(it.hit * 8); ctx.globalAlpha = 1 - it.hit * 2; }
      if (it.kind === 'bottle') {
        ctx.fillStyle = '#5a7a3a'; ctx.beginPath(); ctx.roundRect(-5, -16, 10, 16, 2); ctx.fill(); ctx.fillRect(-2, -23, 4, 8);
        ctx.fillStyle = '#efe6d4'; ctx.fillRect(-5, -11, 10, 5);
      } else {
        ctx.fillStyle = it.kind === 'gold' ? '#f0c43a' : '#e8e0c8';
        ctx.beginPath(); ctx.roundRect(-7, -15, 14, 15, 2); ctx.fill();
        ctx.fillStyle = it.kind === 'gold' ? C.gold : '#5a9a3a'; ctx.fillRect(-4, -11, 8, 6);
        ctx.strokeStyle = '#8a8070'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, -21); ctx.stroke();
        ctx.fillStyle = '#c0281e'; ctx.fillRect(-2, -24, 4, 3);
      }
      ctx.restore();
    }
    for (const f of this.fx) bigText(ctx, f.str, f.x, f.y - f.t * 25, 8, f.col);
    ctx.strokeStyle = this.cool > 0 ? 'rgba(255,214,106,.5)' : '#ffd76a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(this.cx, this.cy, 7, 0, Math.PI * 2); ctx.moveTo(this.cx - 11, this.cy); ctx.lineTo(this.cx + 11, this.cy); ctx.moveTo(this.cx, this.cy - 11); ctx.lineTo(this.cx, this.cy + 11); ctx.stroke();
    glass(ctx, 4, 218, W - 8, 18, 3);
    text(ctx, 'Flèches : viser · Entrée : tirer · Sachets de tisane +10 · Sachet doré +40 · Bouteilles : -15 !', 9, 224, CREAM, 5.5, 600);
  }
}

/** 9. Pyramide de verres : empiler les verres le plus haut possible. */
class GlassStack {
  constructor() {
    this.score = 0; this.stack = [{ x: 130, w: 60 }]; this.perfects = 0; this.cam = 0; this.spawn();
  }
  spawn() {
    const top = this.stack.at(-1);
    this.cur = { x: 20, w: top.w, dir: 1 };
    this.speed = 90 + this.stack.length * 7;
    this.state = 'move';
  }
  update(dt) {
    this.cam += ((Math.max(0, this.stack.length - 6) * 14) - this.cam) * Math.min(1, dt * 5);
    if (this.state === 'move') {
      this.cur.x += this.cur.dir * this.speed * dt;
      if (this.cur.x + this.cur.w > 300) this.cur.dir = -1; if (this.cur.x < 20) this.cur.dir = 1;
      if (input.wasPressed('ok')) {
        const top = this.stack.at(-1);
        const a = Math.max(this.cur.x, top.x), b = Math.min(this.cur.x + this.cur.w, top.x + top.w);
        if (b - a <= 2) { this.state = 'fall'; this.t = 0; sfx('faint'); return; }
        if (Math.abs(this.cur.x - top.x) < 2.5) { this.stack.push({ x: top.x, w: top.w, perfect: true }); this.perfects++; this.score += 25; sfx('chain'); }
        else { this.stack.push({ x: a, w: b - a }); this.score += 10; sfx('ok'); }
        this.spawn();
      }
    } else if (this.state === 'fall') { this.t += dt; if (this.t > 1.3) this.over = true; }
  }
  draw(ctx) {
    barScene(ctx, 214);
    hud(ctx, 'Pyramide de verres', this.score, `Étage ${this.stack.length - 1}`);
    const level = (i) => 214 - (i + 1) * 14 + this.cam;
    this.stack.forEach((s, i) => {
      const y = level(i);
      if (y > 240 || y < -20) return;
      ctx.fillStyle = s.perfect ? 'rgba(255,230,150,.35)' : 'rgba(210,235,250,.28)';
      ctx.beginPath(); ctx.roundRect(s.x, y, s.w, 13, 2); ctx.fill();
      ctx.strokeStyle = 'rgba(235,248,255,.8)'; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(s.x + 2, y + 2, 1.2, 9);
    });
    const yc = level(this.stack.length) + (this.state === 'fall' ? this.t * this.t * 300 : 0);
    ctx.fillStyle = 'rgba(210,235,250,.4)'; ctx.beginPath(); ctx.roundRect(this.cur.x, yc, this.cur.w, 13, 2); ctx.fill();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 0.8; ctx.stroke();
    text(ctx, 'Entrée : poser le verre. Ce qui dépasse tombe !', 12, 222, CREAM, 6.2, 600);
    if (this.perfects) text(ctx, `Poses parfaites : ${this.perfects}`, 220, 26, '#ffd76a', 6, 700);
  }
}

// =====================================================================
// Catalogue et écran de sélection
// =====================================================================
export const MINIGAMES = [
  { id: 'flip', name: 'Bottle flip', make: () => new BottleFlip(), tiers: [45, 120, 240],
    desc: 'Le grand classique : fais tournoyer une bouteille d\'eau et fais-la retomber debout. Un tiers d\'eau, c\'est l\'idéal. Sur le bouchon, c\'est le jackpot !', keys: 'Maintenir puis lâcher Entrée' },
  { id: 'slide', name: 'La glissade du comptoir', make: () => new CounterSlide(), tiers: [150, 280, 420],
    desc: 'Fais glisser un verre d\'eau le long du comptoir jusqu\'au client. Attention aux taches collantes qui freinent, et au bout du comptoir !', keys: 'Entrée au bon moment de la jauge' },
  { id: 'pour', name: 'Verser au trait', make: () => new LayerPour(), tiers: [400, 620, 800],
    desc: 'Monte un pousse-café de sirops, couche par couche, en t\'arrêtant pile sur chaque trait. Le débit accélère : sang-froid !', keys: 'Maintenir Entrée pour verser' },
  { id: 'chamboule', name: 'Chamboule-tout', make: () => new KnockDown(), tiers: [180, 330, 480],
    desc: 'Trois balles pour faire tomber la pyramide de canettes vides. Vise d\'abord en largeur, puis en hauteur.', keys: 'Entrée deux fois pour viser' },
  { id: 'anneaux', name: 'Lancer d\'anneaux', make: () => new RingToss(), tiers: [90, 180, 280],
    desc: 'Lance des anneaux sur les goulots des bouteilles vides. Plus elles sont loin, plus elles rapportent.', keys: 'Entrée, puis maintenir et lâcher' },
  { id: 'rythme', name: 'Shaker en rythme', make: () => new ShakerRhythm(), tiers: [3000, 6500, 10000],
    desc: 'Secoue le shaker en rythme : appuie sur la bonne flèche quand elle touche la ligne. Les combos multiplient les points.', keys: 'Flèches' },
  { id: 'memoire', name: 'Mémoire du barman', make: () => new BarMemory(), tiers: [70, 180, 330],
    desc: 'Retiens l\'ordre des ingrédients de la recette et refais-la sans te tromper. Elle s\'allonge à chaque tour.', keys: 'Flèches' },
  { id: 'bouchons', name: 'Tir aux bouchons', make: () => new CorkGallery(), tiers: [150, 300, 480],
    desc: 'Au stand de tir, dégomme les sachets de tisane de la Team Tisane avec des bouchons. Épargne les bouteilles !', keys: 'Flèches pour viser, Entrée pour tirer' },
  { id: 'pyramide', name: 'Pyramide de verres', make: () => new GlassStack(), tiers: [100, 220, 380],
    desc: 'Empile les verres le plus haut possible. Ce qui dépasse tombe : vise la pose parfaite pour garder toute la largeur.', keys: 'Entrée pour poser' },
];

/** Enregistre une partie : record, paliers atteints (récompenses), prime du jour. Renvoie le bilan. */
export function recordGame(st, game, score) {
  st.minigames ??= {};
  const rec = (st.minigames[game.id] ??= { best: 0, tier: 0, plays: 0, day: null });
  rec.plays++;
  bump(st, 'minigames');
  const newBest = score > rec.best;
  rec.best = Math.max(rec.best, score);
  const tier = game.tiers.filter((s) => score >= s).length;
  const rewards = [];
  const reached = [];
  for (let k = rec.tier; k < tier; k++) { rewards.push(...TIER_REWARDS[k]); reached.push(TIER_NAMES[k]); }
  rec.tier = Math.max(rec.tier, tier);
  const today = todayKey();
  if (rec.day !== today && score > 0) { rec.day = today; rewards.push({ item: pick(DAILY_PRIZE), qty: 1 }); }
  for (const r of rewards) st.items[r.item] = (st.items[r.item] ?? 0) + r.qty;
  return { score, newBest, tier, reached, rewards };
}

export class MiniGamesScreen {
  constructor(state, startId = null) {
    this.state = state;
    this.index = Math.max(0, MINIGAMES.findIndex((g) => g.id === startId));
    this.game = null;
    this.result = null;
    if (startId) this.start();
  }
  start() {
    this.def = MINIGAMES[this.index];
    this.game = this.def.make();
    this.result = null;
    sfx('open');
  }
  update(dt) {
    if (this.game) {
      if (input.wasPressed('back')) { this.game = null; sfx('back'); return; }
      this.game.update(dt);
      if (this.game.over) {
        this.result = recordGame(this.state, this.def, this.game.score);
        this.last = this.game; this.game = null;
        sfx(this.result.tier ? 'win' : 'lose');
      }
      return;
    }
    if (this.result) {
      if (input.wasPressed('ok')) { this.start(); return; }
      if (input.wasPressed('back')) { this.result = null; sfx('back'); }
      return;
    }
    if (input.wasPressed('back')) { this.closed = true; sfx('back'); return; }
    if (input.wasPressed('up')) { this.index = (this.index + MINIGAMES.length - 1) % MINIGAMES.length; sfx('move'); }
    if (input.wasPressed('down')) { this.index = (this.index + 1) % MINIGAMES.length; sfx('move'); }
    if (input.wasPressed('ok')) this.start();
  }
  draw(ctx, t) {
    if (this.game) { this.game.draw(ctx, t); return; }
    if (this.result) { this.last.draw(ctx, t); this.drawResult(ctx); return; }
    backdrop(ctx, 'Mini-jeux', 'martini', t);
    const recs = this.state.minigames ?? {};
    box(ctx, 8, 26, 128, 198);
    MINIGAMES.forEach((g, i) => {
      const y = 31 + i * 21;
      const sel = i === this.index;
      if (sel) { ctx.fillStyle = 'rgba(226,190,114,.16)'; ctx.beginPath(); ctx.roundRect(11, y - 1, 122, 20, 2); ctx.fill(); }
      text(ctx, g.name, 16, y + 2, sel ? INK : MUTED, 6.8, sel ? 800 : 600);
      const r = recs[g.id];
      for (let k = 0; k < 3; k++) { ctx.fillStyle = r && r.tier > k ? TIER_COLORS[k] : 'rgba(120,100,80,.25)'; ctx.beginPath(); ctx.arc(19 + k * 7, y + 13.5, 2.3, 0, Math.PI * 2); ctx.fill(); }
      text(ctx, r ? `Record ${r.best}` : 'Jamais joué', 42, y + 10.5, MUTED, 5.4, 600);
    });
    const g = MINIGAMES[this.index];
    const r = recs[g.id];
    box(ctx, 142, 26, 170, 198);
    text(ctx, g.name, 150, 33, ACCENT, 10, 700, SERIF);
    wrap(ctx, g.desc, 154, 6.5).forEach((line, i) => text(ctx, line, 150, 50 + i * 9, INK, 6.5, 500));
    text(ctx, 'Commandes', 150, 112, ACCENT, 6.5, 800);
    text(ctx, g.keys, 150, 121, INK, 6.3, 500);
    text(ctx, 'Paliers', 150, 136, ACCENT, 6.5, 800);
    g.tiers.forEach((s, k) => {
      const got = r && r.tier > k;
      ctx.fillStyle = TIER_COLORS[k]; ctx.beginPath(); ctx.arc(154, 148.5 + k * 11, 3, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${TIER_NAMES[k]} : ${s} pts`, 160, 145 + k * 11, got ? C.hp : INK, 6.2, got ? 800 : 600);
      text(ctx, got ? 'obtenu' : rewardLabel(TIER_REWARDS[k]), 232, 145.5 + k * 11, got ? C.hp : MUTED, 5.3, 600);
    });
    text(ctx, `Record : ${r?.best ?? 0}   ·   Parties : ${r?.plays ?? 0}`, 150, 184, INK, 6.3, 700);
    const prize = r?.day !== todayKey();
    text(ctx, prize ? 'Prime du jour disponible : un ingrédient' : 'Prime du jour déjà gagnée', 150, 194, prize ? C.hp : MUTED, 6, 700);
    text(ctx, 'On joue avec de l\'eau et des verres vides : santé !', 150, 210, MUTED, 5.4, 500);
    footer(ctx, '▲▼ choisir · Entrée : jouer · Échap : retour (en partie : abandonner)');
  }
  drawResult(ctx) {
    ctx.fillStyle = 'rgba(10,6,10,.55)'; ctx.fillRect(0, 0, W, H);
    const res = this.result;
    glass(ctx, 60, 50, 200, 140, 5);
    text(ctx, this.def.name, 72, 58, GOLD, 9, 700, SERIF);
    bigText(ctx, `${res.score} points`, 160, 90, 16, res.newBest ? '#ffd76a' : CREAM);
    if (res.newBest) text(ctx, 'Nouveau record !', 130, 103, '#ffd76a', 7, 800);
    let y = 116;
    if (res.reached.length) { text(ctx, `Palier ${res.reached.join(', ')} atteint !`, 72, y, '#9be09b', 7, 800); y += 11; }
    if (res.rewards.length) { text(ctx, `Tu reçois : ${rewardLabel(res.rewards)}`, 72, y, CREAM, 6.3, 600); y += 10; }
    else { text(ctx, 'Prochain palier : ' + (this.def.tiers.find((s) => s > res.score) ?? '—') + ' pts', 72, y, 'rgba(243,234,216,.7)', 6.3, 600); y += 10; }
    text(ctx, 'Entrée : rejouer · Échap : retour à la liste', 72, 176, 'rgba(243,234,216,.6)', 6, 600);
  }
}
