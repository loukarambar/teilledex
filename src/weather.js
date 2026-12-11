// Météo dynamique par région : elle change toutes les quelques minutes de jeu,
// modifie quelles bouteilles sortent, l'environnement (le gel fige l'eau) et les combats de la zone.
import { W, H, glass, text, CREAM } from './ui.js';

export const WEATHER_PERIOD = 150; // secondes de jeu entre deux bulletins

export const WEATHERS = {
  clair: {
    name: 'Beau temps', short: 'Clair',
    battle: { fire: 1.1, citrus: 1.15 },
    spawn: { terroir_raisin: 1.25 },
    battleMsg: 'Grand soleil : les agrumes et le feu sont un peu plus vifs.',
  },
  canicule: {
    name: 'Canicule', short: 'Canicule',
    battle: { fire: 1.3, ice: 0.75, wave: 0.9 },
    spawn: { bulles_soif: 1.6, sucre_anis: 1.5, fut_tourbe: 0.6 },
    sleepy: 2, // les bouteilles font la sieste
    battleMsg: 'Canicule : le feu brûle plus fort, la glace fond à vue d\'œil.',
  },
  pluie: {
    name: 'Pluie', short: 'Pluie',
    battle: { wave: 1.3, splash: 1.2, bubbles: 1.1, fire: 0.7 },
    spawn: { bulles_soif: 1.8, terroir_raisin: 1.3 },
    active: 1.4, // plus de bouteilles dehors
    battleMsg: 'Il pleut : les attaques d\'eau sont renforcées, le feu peine à prendre.',
  },
  orage: {
    name: 'Orage', short: 'Orage',
    battle: { wave: 1.2, bubbles: 1.25, cork: 1.15, fire: 0.8 },
    spawn: { sec_frappe: 1.6, bulles_soif: 1.3 },
    aggressive: 1.6, // les bouteilles chargent de plus loin
    battleMsg: 'Orage : l\'électricité dans l\'air fait mousser bulles et bouchons !',
  },
  brouillard: {
    name: 'Brouillard', short: 'Brume',
    battle: { fog: 1.35 },
    spawn: { sucre_anis: 2, fut_tourbe: 1.3 },
    extras: ['B01'], // on raconte qu'un pastis légendaire rôde dans la brume...
    sight: 0.5, // les dresseurs voient moins loin
    battleMsg: 'Brouillard épais : les attaques de brume et d\'anis sont redoutables.',
  },
  gel: {
    name: 'Gel', short: 'Gel',
    battle: { ice: 1.35, fire: 0.85, splash: 0.9 },
    spawn: { sec_frappe: 2, terroir_raisin: 0.6 },
    extras: ['B05', 'B18'],
    freezes: true, // l'eau gèle : on peut marcher dessus
    battleMsg: 'Gel : les attaques glacées frappent fort. L\'eau a gelé !',
  },
};

// Climat de chaque région (poids des bulletins). Les intérieurs n'ont pas de météo.
const CLIMATES = {
  bourg: { clair: 4, pluie: 2, brouillard: 1, orage: 1, gel: 1, canicule: 1 },
  route: { clair: 3, pluie: 2, orage: 1, brouillard: 2, canicule: 2, gel: 1 },
  vignoble: { clair: 3, canicule: 2, brouillard: 2, gel: 3, pluie: 1, orage: 1 },
  halles: { clair: 3, pluie: 3, orage: 1, brouillard: 1, canicule: 1, gel: 1 },
  ruelle: { clair: 2, pluie: 3, brouillard: 2, orage: 1 },
  chais: { clair: 2, pluie: 3, brouillard: 3, orage: 2, gel: 2 },
};

export const hasWeather = (mapId) => !!CLIMATES[mapId];

function hash(n) { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }
function strHash(s) { let h = 7; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

/** Bulletin d'une région pour une période donnée (déterministe). Deux périodes de suite ne se répètent pas trop. */
export function weatherFor(mapId, period) {
  const climate = CLIMATES[mapId];
  if (!climate) return null;
  const r = hash(strHash(mapId) + period * 7919);
  const total = Object.values(climate).reduce((s, w) => s + w, 0);
  let acc = r * total;
  for (const [k, w] of Object.entries(climate)) if ((acc -= w) <= 0) return k;
  return 'clair';
}

/** Multiplicateur de dégâts dû à la météo pour une attaque d'un type d'animation donné. */
export function weatherDamage(kind, attackKind) {
  return WEATHERS[kind]?.battle?.[attackKind] ?? 1;
}

// ---------- Rendu (particules calculées à partir du temps : aucun état) ----------
const rnd = (i, s) => hash(i * 131 + s * 7);

/**
 * Dessine la météo par-dessus la scène. `k` : intensité 0..1 (fondu entre deux bulletins).
 * opts.camX/camY décalent légèrement les particules pour qu'elles suivent le monde.
 */
export function drawWeather(ctx, kind, t, k = 1, opts = {}) {
  if (!kind || k <= 0) return;
  const s = t / 1000;
  const ox = (opts.camX ?? 0) * 0.6, oy = (opts.camY ?? 0) * 0.6;
  const wrap = (v, m) => ((v % m) + m) % m;
  ctx.save();
  if (kind === 'pluie' || kind === 'orage') {
    const heavy = kind === 'orage';
    ctx.fillStyle = `rgba(30,40,70,${(heavy ? 0.28 : 0.16) * k})`;
    ctx.fillRect(0, 0, W, H);
    const n = heavy ? 150 : 95;
    ctx.strokeStyle = `rgba(200,215,240,${0.42 * k})`;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sp = 260 + rnd(i, 1) * 120;
      const x = wrap(rnd(i, 2) * (W + 60) - ox + s * sp * 0.28, W + 60) - 30;
      const y = wrap(rnd(i, 3) * (H + 40) - oy + s * sp, H + 40) - 20;
      const len = 5 + rnd(i, 4) * 4;
      ctx.moveTo(x, y); ctx.lineTo(x - len * 0.28, y - len);
    }
    ctx.stroke();
    // Éclaboussures au sol
    ctx.strokeStyle = `rgba(210,225,250,${0.35 * k})`;
    for (let i = 0; i < 22; i++) {
      const life = wrap(s * 2.2 + rnd(i, 5), 1);
      const x = wrap(rnd(i, 6) * W * 1.7 - ox, W), y = wrap(rnd(i, 7) * H * 1.3 - oy, H);
      ctx.globalAlpha = (1 - life) * k;
      ctx.beginPath(); ctx.ellipse(x, y, 1 + life * 3, 0.5 + life * 1.1, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (heavy) {
      // Éclair : un flash bref toutes les quelques secondes
      const slot = Math.floor(s / 3.7), f = s - slot * 3.7;
      if (rnd(slot, 9) < 0.55 && f < 0.32) {
        const a = (f < 0.08 ? 0.55 : f > 0.16 && f < 0.22 ? 0.4 : 0.08) * k;
        ctx.fillStyle = `rgba(235,240,255,${a})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
  } else if (kind === 'gel') {
    ctx.fillStyle = `rgba(200,225,255,${0.14 * k})`;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const sp = 14 + rnd(i, 1) * 16, r = 0.5 + rnd(i, 2) * 1.1;
      const x = wrap(rnd(i, 3) * W - ox + Math.sin(s * 1.3 + i) * 6, W);
      const y = wrap(rnd(i, 4) * H - oy + s * sp, H);
      ctx.fillStyle = `rgba(255,255,255,${(0.55 + rnd(i, 5) * 0.4) * k})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'brouillard') {
    ctx.fillStyle = `rgba(200,200,205,${0.18 * k})`;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {
      const x = wrap(rnd(i, 1) * (W + 200) - ox * 0.5 + s * (5 + rnd(i, 2) * 6), W + 200) - 100;
      const y = wrap(rnd(i, 3) * (H + 120) - oy * 0.5, H + 120) - 60;
      const r = 60 + rnd(i, 4) * 50;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(225,225,230,${0.32 * k})`); g.addColorStop(1, 'rgba(225,225,230,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else if (kind === 'canicule') {
    ctx.fillStyle = `rgba(255,170,60,${0.1 * k})`;
    ctx.fillRect(0, 0, W, H);
    // Rayons de soleil depuis le coin
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = 0.45 + i * 0.22 + Math.sin(s * 0.4 + i) * 0.04;
      ctx.fillStyle = `rgba(255,220,140,${0.05 * k})`;
      ctx.beginPath(); ctx.moveTo(W + 10, -10);
      ctx.lineTo(W + 10 - Math.cos(a) * 500, -10 + Math.sin(a) * 500);
      ctx.lineTo(W + 10 - Math.cos(a + 0.08) * 500, -10 + Math.sin(a + 0.08) * 500);
      ctx.closePath(); ctx.fill();
    }
    const g = ctx.createRadialGradient(W, 0, 0, W, 0, 140);
    g.addColorStop(0, `rgba(255,230,160,${0.22 * k})`); g.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (kind === 'clair') {
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(W, 0, 0, W, 0, 120);
    g.addColorStop(0, `rgba(255,240,200,${0.1 * k})`); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

/** Glace sur les cases d'eau (le gel fige rivières et lacs). Les bords suivent la forme de l'eau. */
export function drawIce(ctx, map, camX, camY, t, k = 1) {
  if (k <= 0) return;
  const T = 16;
  const isW = (x, y) => '~'.includes(map.rows[y]?.[x] ?? '');
  const x0 = Math.max(0, Math.floor(camX / T)), y0 = Math.max(0, Math.floor(camY / T));
  const cells = [];
  for (let y = y0; y <= y0 + H / T + 1; y++) for (let x = x0; x <= x0 + W / T + 1; x++) if (isW(x, y)) cells.push([x, y]);
  if (!cells.length) return;
  ctx.save();
  ctx.globalAlpha = k;
  // Une seule forme pour toute la glace (pas de jointures visibles entre les cases)
  ctx.beginPath();
  for (const [x, y] of cells) {
    const px = x * T - camX, py = y * T - camY;
    const u = !isW(x, y - 1), d = !isW(x, y + 1), l = !isW(x - 1, y), r = !isW(x + 1, y);
    const ins = 1.5, R = 5;
    ctx.roundRect(px + (l ? ins : -0.3), py + (u ? ins : -0.3), T - (l ? ins : -0.3) - (r ? ins : -0.3), T - (u ? ins : -0.3) - (d ? ins : -0.3),
      [u && l ? R : 0, u && r ? R : 0, d && r ? R : 0, d && l ? R : 0]);
  }
  const g = ctx.createLinearGradient(0, -camY * 0.2, W * 0.6, H);
  g.addColorStop(0, "#e8f4fc"); g.addColorStop(0.5, "#cfe4f2"); g.addColorStop(1, "#b4d2e8");
  ctx.fillStyle = g;
  ctx.fill();
  // Fissures, reflets qui glissent
  ctx.strokeStyle = "rgba(110,150,185,.45)"; ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (const [x, y] of cells) {
    const h1 = hash(x * 73 + y * 151);
    if (h1 < 0.45) continue;
    const px = x * T - camX, py = y * T - camY;
    ctx.moveTo(px + 2 + h1 * 6, py + 3); ctx.lineTo(px + 7 + h1 * 3, py + 8); ctx.lineTo(px + 5 + h1 * 8, py + 15);
    if (h1 > 0.75) { ctx.moveTo(px + 7 + h1 * 3, py + 8); ctx.lineTo(px + 16, py + 6 + h1 * 4); }
  }
  ctx.stroke();
  for (const [x, y] of cells) {
    const h1 = hash(x * 31 + y * 97);
    const sheen = (Math.sin(t / 900 + x * 0.5 + y * 0.3) + 1) / 2;
    ctx.fillStyle = `rgba(255,255,255,${0.12 + sheen * 0.4})`;
    ctx.fillRect(x * T - camX + 2 + h1 * 8, y * T - camY + 4 + h1 * 6, 5, 0.8);
  }
  ctx.restore();
}

/** Pastille météo en haut à droite. */
export function drawWeatherChip(ctx, kind, alpha = 1) {
  const w = WEATHERS[kind];
  if (!w) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `600 7px ${'Inter, sans-serif'}`;
  const tw = ctx.measureText(w.short).width;
  const bw = tw + 22, x = W - bw - 6, y = 6;
  glass(ctx, x, y, bw, 14, 3);
  drawWeatherIcon(ctx, kind, x + 8, y + 7);
  text(ctx, w.short, x + 15, y + 3.5, CREAM, 7, 600);
  ctx.restore();
}

export function drawWeatherIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  const cloud = (c) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(-2, 0.5, 2.3, 0, Math.PI * 2); ctx.arc(1, -0.8, 2.8, 0, Math.PI * 2); ctx.arc(3.3, 1, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-2, 0.5, 5.3, 2.4);
  };
  if (kind === 'clair' || kind === 'canicule') {
    ctx.strokeStyle = kind === 'canicule' ? '#ff8a3a' : '#ffd36a'; ctx.lineWidth = 0.8;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 3.2, Math.sin(a) * 3.2); ctx.lineTo(Math.cos(a) * 4.6, Math.sin(a) * 4.6); ctx.stroke(); }
    ctx.fillStyle = kind === 'canicule' ? '#ff9a4a' : '#ffd36a'; ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'pluie' || kind === 'orage') {
    ctx.translate(0, -1.5);
    cloud(kind === 'orage' ? '#8a8fa0' : '#c8d2e0');
    if (kind === 'orage') { ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.moveTo(0.5, 2.5); ctx.lineTo(-1, 5.2); ctx.lineTo(0.6, 5); ctx.lineTo(-0.4, 7.4); ctx.lineTo(2, 4.2); ctx.lineTo(0.5, 4.4); ctx.lineTo(1.6, 2.5); ctx.fill(); }
    else { ctx.strokeStyle = '#7fb2ff'; ctx.lineWidth = 0.7; for (const dx of [-2, 0.5, 3]) { ctx.beginPath(); ctx.moveTo(dx, 3.6); ctx.lineTo(dx - 0.6, 5.6); ctx.stroke(); } }
  } else if (kind === 'brouillard') {
    ctx.strokeStyle = '#d8d8de'; ctx.lineWidth = 1; ctx.lineCap = 'round';
    for (const [dy, w] of [[-2.5, 4], [0, 5], [2.5, 3.5]]) { ctx.beginPath(); ctx.moveTo(-w, dy); ctx.lineTo(w, dy); ctx.stroke(); }
  } else if (kind === 'gel') {
    ctx.strokeStyle = '#bfe4ff'; ctx.lineWidth = 0.8; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 4.3, Math.sin(a) * 4.3); ctx.lineTo(-Math.cos(a) * 4.3, -Math.sin(a) * 4.3); ctx.stroke();
    }
  }
  ctx.restore();
}
