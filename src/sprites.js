// Sprites vectoriels des bouteilles et des cocktails, modélisés bouteille par bouteille.
// Chaque bouteille a son profil de verre (silhouette), sa matière (verre teinté, cristal, céramique),
// son bouchage et une étiquette dessinée à la main dans l'esprit de la vraie, sans copier de logo déposé :
// on reprend la forme, les couleurs et la composition, avec le nom écrit dans une typographie neutre.
// Les cocktails sont servis dans leur verre d'usage, avec glace, garnitures et bords givrés.
import { DB } from './data.js';
// Version mise en cache dans l'atlas (même signature) : c'est elle qu'utilisent les scènes.
export { drawCreatureSprite } from './spritecache.js';

const SERIF = '"Playfair Display", Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';

// ---------- Couleurs ----------
function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function rgba(hex, a) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; }
function shade(hex, f) {
  const c = rgb(hex).map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return `rgb(${c.join(',')})`;
}

// ---------- Outils de dessin ----------
/** Silhouette lissée à partir d'un profil [[hauteur 0..1, demi-largeur relative à h], …]. */
function profilePath(ctx, pts, cx, baseY, h, sharp = false) {
  const P = pts.map(([y, w]) => [w * h, baseY - y * h]);
  const n = P.length;
  const r = sharp ? 0.6 : Math.min(P[0][0] * 0.35, h * 0.04);
  // Côté k (1 = droite, -1 = gauche) en suivant les indices donnés ; épaules arrondies par courbes quadratiques
  const side = (k, idx) => {
    for (let j = 1; j < idx.length; j++) {
      const [w, y] = P[idx[j]];
      if (sharp || j === idx.length - 1) { ctx.lineTo(cx + k * w, y); continue; }
      const [nw, ny] = P[idx[j + 1]];
      ctx.quadraticCurveTo(cx + k * w, y, cx + (k * (w + nw)) / 2, (y + ny) / 2);
    }
  };
  const up = [...Array(n).keys()];
  const by = P[0][1]; // bas de la forme (sol pour une bouteille, haut de la jambe pour un verre à pied)
  ctx.beginPath();
  ctx.moveTo(cx - P[0][0] + r, by);
  ctx.lineTo(cx + P[0][0] - r, by);
  ctx.quadraticCurveTo(cx + P[0][0], by, cx + P[0][0], by - r);
  side(1, up);
  ctx.lineTo(cx - P[n - 1][0], P[n - 1][1]);
  side(-1, up.slice().reverse());
  ctx.lineTo(cx - P[0][0], by - r);
  ctx.quadraticCurveTo(cx - P[0][0], by, cx - P[0][0] + r, by);
  ctx.closePath();
}

/** Demi-largeur du profil à une hauteur donnée (0..1), par interpolation. */
function widthAt(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    if (y <= pts[i][0]) {
      const [y0, w0] = pts[i - 1], [y1, w1] = pts[i];
      return w0 + ((w1 - w0) * (y - y0)) / Math.max(1e-6, y1 - y0);
    }
  }
  return pts[pts.length - 1][1];
}

/** Texte centré qui rétrécit pour tenir dans la largeur. */
function label(ctx, str, cx, y, maxW, size, color, { font = SERIF, weight = 700, spacing = 0 } = {}) {
  let s = size;
  ctx.font = `${weight} ${s}px ${font}`;
  while (ctx.measureText(str).width + spacing * str.length > maxW && s > 1) { s *= 0.92; ctx.font = `${weight} ${s}px ${font}`; }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, cx, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
}

// ---------- Décors d'étiquettes (motifs génériques) ----------
const motif = {
  sun(ctx, cx, cy, r, col) {
    ctx.fillStyle = col;
    for (let i = 0; i < 12; i++) {
      const a = Math.PI + (i / 11) * Math.PI;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - 0.08) * r * 1.7, cy + Math.sin(a - 0.08) * r * 1.7); ctx.lineTo(cx + Math.cos(a + 0.08) * r * 1.7, cy + Math.sin(a + 0.08) * r * 1.7); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, 0); ctx.fill();
  },
  waves(ctx, x, y, w, col, amp = 0.6) {
    ctx.strokeStyle = col; ctx.lineWidth = amp * 0.7;
    ctx.beginPath();
    for (let i = 0; i <= w; i += 0.5) ctx.lineTo(x + i, y + Math.sin(i * 1.4) * amp);
    ctx.stroke();
  },
  pines(ctx, x, y, w, hh, col) {
    ctx.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      const px = x + (i + 0.5) * (w / 5), ph = hh * (0.7 + (i % 2) * 0.3);
      ctx.fillRect(px - 0.15, y - ph * 0.3, 0.3, ph * 0.3);
      ctx.beginPath(); ctx.ellipse(px, y - ph * 0.65, w / 14, ph * 0.38, 0, 0, Math.PI * 2); ctx.fill();
    }
  },
  mill(ctx, cx, cy, s, col) { // moulin à sucre / moulin à vent
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = s * 0.08;
    ctx.beginPath(); ctx.moveTo(cx - s * 0.35, cy + s * 0.6); ctx.lineTo(cx - s * 0.22, cy - s * 0.2); ctx.lineTo(cx + s * 0.22, cy - s * 0.2); ctx.lineTo(cx + s * 0.35, cy + s * 0.6); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.3); ctx.lineTo(cx + Math.cos(a) * s * 0.7, cy - s * 0.3 + Math.sin(a) * s * 0.7); ctx.stroke();
    }
  },
  mountains(ctx, x, y, w, hh, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w * 0.15, y - hh * 0.3, x + w * 0.28, y - hh * 0.35);
    ctx.quadraticCurveTo(x + w * 0.36, y - hh * 1.05, x + w * 0.46, y - hh * 0.9); // pain de sucre
    ctx.quadraticCurveTo(x + w * 0.54, y - hh * 0.4, x + w * 0.66, y - hh * 0.5);
    ctx.quadraticCurveTo(x + w * 0.82, y - hh * 0.7, x + w, y - hh * 0.2);
    ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
  },
  arches(ctx, x, y, w, hh, col) {
    ctx.strokeStyle = col; ctx.lineWidth = hh * 0.08;
    for (let i = 0; i < 3; i++) {
      const ax = x + (i + 0.5) * (w / 3), r = w / 8;
      ctx.beginPath(); ctx.moveTo(ax - r, y); ctx.lineTo(ax - r, y - hh * 0.55); ctx.arc(ax, y - hh * 0.55, r, Math.PI, 0); ctx.lineTo(ax + r, y); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  },
  crest(ctx, cx, cy, s, fill, line) {
    ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = s * 0.08;
    ctx.beginPath(); ctx.moveTo(cx - s * 0.5, cy - s * 0.5); ctx.lineTo(cx + s * 0.5, cy - s * 0.5); ctx.lineTo(cx + s * 0.5, cy); ctx.quadraticCurveTo(cx + s * 0.45, cy + s * 0.5, cx, cy + s * 0.65); ctx.quadraticCurveTo(cx - s * 0.45, cy + s * 0.5, cx - s * 0.5, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
  },
  grapes(ctx, cx, cy, s, col) {
    ctx.fillStyle = col;
    const rows = [3, 2, 1];
    rows.forEach((n, r) => { for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(cx + (i - (n - 1) / 2) * s * 0.36, cy + r * s * 0.3, s * 0.18, 0, Math.PI * 2); ctx.fill(); } });
    ctx.strokeStyle = col; ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.2); ctx.lineTo(cx + s * 0.15, cy - s * 0.45); ctx.stroke();
  },
  apple(ctx, cx, cy, s, red, leaf) {
    ctx.fillStyle = red;
    ctx.beginPath(); ctx.arc(cx - s * 0.18, cy, s * 0.32, 0, Math.PI * 2); ctx.arc(cx + s * 0.18, cy, s * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = leaf; ctx.beginPath(); ctx.ellipse(cx + s * 0.22, cy - s * 0.42, s * 0.22, s * 0.1, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(cx - s * 0.28, cy - s * 0.1, s * 0.08, 0, Math.PI * 2); ctx.fill();
  },
  rose(ctx, cx, cy, s, col) { // rosette (emblème du Floc)
    ctx.fillStyle = col;
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * s * 0.28, cy + Math.sin(a) * s * 0.28, s * 0.22, s * 0.14, a, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#e8c24a'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.14, 0, Math.PI * 2); ctx.fill();
  },
  stag(ctx, cx, cy, s, col) {
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = s * 0.06;
    ctx.beginPath(); ctx.ellipse(cx, cy, s * 0.14, s * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + k * s * 0.08, cy - s * 0.15); ctx.lineTo(cx + k * s * 0.35, cy - s * 0.5); ctx.moveTo(cx + k * s * 0.22, cy - s * 0.32); ctx.lineTo(cx + k * s * 0.42, cy - s * 0.3); ctx.stroke(); }
  },
  leaf(ctx, cx, cy, s, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(cx, cy, s * 0.5, s * 0.22, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = s * 0.04; ctx.beginPath(); ctx.moveTo(cx - s * 0.4, cy + s * 0.25); ctx.lineTo(cx + s * 0.4, cy - s * 0.25); ctx.stroke();
  },
};

// ---------- Les 20 bouteilles ----------
// glass : teinte du verre ; tint : opacité de la teinte ; liquid / fill : couleur et niveau du liquide
// label(ctx, x, y, w, hh) : étiquette dessinée dans le rectangle donné (déjà découpé à la silhouette)
const BOTTLES = {
  // Jône : pastis landais (marque du jeu) — bouteille à pastis classique, liquide ambré, étiquette bleue au soleil
  B01: {
    p: [[0, .135], [.6, .135], [.7, .105], [.77, .052], [1, .05]], glass: '#e8eef0', tint: .12, liquid: '#d8a22a', fill: .83,
    cap: { kind: 'screw', color: '#1d4a94', band: '#e8c64a' },
    labels: [{ y0: .1, y1: .5, draw(ctx, x, y, w, hh) {
      const g = ctx.createLinearGradient(0, y, 0, y + hh); g.addColorStop(0, '#1f4f9a'); g.addColorStop(1, '#173a72');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, hh);
      motif.sun(ctx, x + w / 2, y + hh * 0.42, hh * 0.13, '#f0c43a');
      motif.waves(ctx, x, y + hh * 0.5, w, 'rgba(255,255,255,.7)', hh * 0.02);
      motif.pines(ctx, x + w * 0.1, y + hh * 0.62, w * 0.8, hh * 0.12, '#0f2a50');
      label(ctx, 'JÔNE', x + w / 2, y + hh * 0.74, w * 0.8, hh * 0.15, '#f6e7b8', { spacing: 0.2 });
      label(ctx, 'PASTIS DES LANDES', x + w / 2, y + hh * 0.88, w * 0.85, hh * 0.06, '#f0c43a', { font: SANS });
    } }],
  },
  // Damoiseau blanc 50° : rhum agricole de Guadeloupe — verre clair, rhum blanc, étiquette blanche, bandeau rouge, moulin
  B02: {
    p: [[0, .13], [.6, .13], [.7, .1], [.78, .048], [1, .048]], glass: '#eef2f0', tint: .1, liquid: '#eef0e6', fill: .82, clearLiquid: true,
    cap: { kind: 'screw', color: '#a8221e', band: '#d4af37' },
    labels: [{ y0: .1, y1: .52, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#f6f3ea'; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = '#b3261e'; ctx.fillRect(x, y + hh * 0.12, w, hh * 0.2);
      label(ctx, 'DAMOISEAU', x + w / 2, y + hh * 0.22, w * 0.85, hh * 0.13, '#fff4e0');
      motif.mill(ctx, x + w / 2, y + hh * 0.52, hh * 0.22, '#2a2420');
      label(ctx, 'RHUM AGRICOLE', x + w / 2, y + hh * 0.76, w * 0.85, hh * 0.07, '#2a2420', { font: SANS });
      label(ctx, 'GUADELOUPE · 50°', x + w / 2, y + hh * 0.87, w * 0.8, hh * 0.06, '#b3261e', { font: SANS });
    } }],
  },
  // Trois Rivières : rhum agricole de Martinique — bouteille plus trapue, rhum ambré, étiquette crème au moulin à vent
  B03: {
    p: [[0, .165], [.55, .165], [.66, .12], [.74, .05], [1, .05]], glass: '#f0ece0', tint: .1, liquid: '#a2561e', fill: .8,
    cap: { kind: 'cork', color: '#1e1a18' },
    labels: [{ y0: .12, y1: .48, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#efe3c4'; ctx.fillRect(x, y, w, hh);
      ctx.strokeStyle = '#6e1a26'; ctx.lineWidth = hh * 0.025; ctx.strokeRect(x + w * 0.06, y + hh * 0.06, w * 0.88, hh * 0.88);
      motif.mill(ctx, x + w / 2, y + hh * 0.38, hh * 0.24, '#2e5a3a');
      label(ctx, 'TROIS RIVIÈRES', x + w / 2, y + hh * 0.68, w * 0.8, hh * 0.1, '#2e5a3a');
      label(ctx, 'MARTINIQUE · VSOP', x + w / 2, y + hh * 0.82, w * 0.75, hh * 0.06, '#6e1a26', { font: SANS });
    } }],
  },
  // Clase Azul Reposado : carafe en céramique blanche peinte à la main en bleu cobalt, haut bouchon céramique
  B04: {
    p: [[0, .1], [.06, .12], [.3, .2], [.52, .215], [.64, .17], [.74, .09], [.8, .065], [.88, .065]], ceramic: '#f3f0ea',
    cap: { kind: 'claseAzul' },
    paint(ctx, cx, baseY, h, pts) {
      const w = widthAt(pts, .5) * h;
      ctx.strokeStyle = '#1d3f8a'; ctx.fillStyle = '#1d3f8a';
      // Bandes et feuilles stylisées peintes au pinceau
      for (const fy of [.12, .62]) { ctx.lineWidth = h * 0.012; ctx.beginPath(); ctx.moveTo(cx - w * 1.2, baseY - fy * h); ctx.lineTo(cx + w * 1.2, baseY - fy * h); ctx.stroke(); }
      for (let i = -4; i <= 4; i++) {
        const lx = cx + i * w * 0.24, ly = baseY - h * 0.38;
        ctx.globalAlpha = 0.9 - Math.abs(i) * 0.1;
        ctx.beginPath(); ctx.ellipse(lx, ly, h * 0.018, h * 0.09, i * 0.12, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(lx + h * 0.02, ly - h * 0.12, h * 0.012, h * 0.04, 0.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = h * 0.006;
      for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.arc(cx + i * w * 0.17, baseY - h * 0.2, h * 0.02, Math.PI, 0); ctx.stroke(); }
      // Médaillon argenté
      ctx.fillStyle = '#c8ccd2'; ctx.beginPath(); ctx.ellipse(cx, baseY - h * 0.53, h * 0.035, h * 0.03, 0, 0, Math.PI * 2); ctx.fill();
    },
  },
  // Poliakov : vodka française — verre clair élancé, grande étiquette rouge et blanche, bouchon rouge
  B05: {
    p: [[0, .125], [.68, .125], [.76, .085], [.83, .045], [1, .045]], glass: '#eef2f4', tint: .1, liquid: '#f2f6f8', fill: .85, clearLiquid: true,
    cap: { kind: 'screw', color: '#b3261e', band: '#d4af37' },
    labels: [{ y0: .14, y1: .58, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#f7f5f0'; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = '#c0281e'; ctx.fillRect(x, y + hh * 0.38, w, hh * 0.34);
      ctx.fillStyle = '#d4af37'; ctx.fillRect(x, y + hh * 0.37, w, hh * 0.015); ctx.fillRect(x, y + hh * 0.72, w, hh * 0.015);
      motif.crest(ctx, x + w / 2, y + hh * 0.2, hh * 0.18, '#d4af37', '#8a6a1a');
      label(ctx, 'POLIAKOV', x + w / 2, y + hh * 0.55, w * 0.88, hh * 0.13, '#ffffff', { spacing: 0.15 });
      label(ctx, 'VODKA', x + w / 2, y + hh * 0.84, w * 0.6, hh * 0.08, '#c0281e', { font: SANS, spacing: 0.3 });
    } }],
  },
  // Bombay : gin — bouteille carrée en verre bleu saphir, côtés gravés de plantes, étiquette argentée, bouchon argent
  B06: {
    p: [[0, .15], [.74, .15], [.79, .11], [.84, .052], [1, .05]], sharp: true, glass: '#2f6fb8', tint: .55, liquid: '#dfeaf5', fill: .86, clearLiquid: true,
    cap: { kind: 'screw', color: '#c8ccd2', band: '#9aa0a8' },
    decor(ctx, cx, baseY, h, pts) {
      // Plantes gravées en relief sur les côtés
      ctx.strokeStyle = 'rgba(220,235,255,.45)'; ctx.lineWidth = h * 0.006;
      const w = pts[0][1] * h;
      for (const k of [-1, 1]) for (let i = 0; i < 6; i++) {
        const y = baseY - h * (0.1 + i * 0.1);
        ctx.beginPath(); ctx.moveTo(cx + k * w * 0.82, y); ctx.quadraticCurveTo(cx + k * w * 0.62, y - h * 0.03, cx + k * w * 0.7, y - h * 0.06); ctx.stroke();
      }
    },
    labels: [{ y0: .2, y1: .56, draw(ctx, x, y, w, hh) {
      const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#d8dde3'); g.addColorStop(.5, '#f4f6f8'); g.addColorStop(1, '#c8ced6');
      ctx.fillStyle = g; ctx.fillRect(x + w * 0.12, y, w * 0.76, hh);
      ctx.strokeStyle = '#2f5fa8'; ctx.lineWidth = hh * 0.02; ctx.strokeRect(x + w * 0.16, y + hh * 0.05, w * 0.68, hh * 0.9);
      ctx.strokeStyle = '#6a8a5a'; ctx.lineWidth = hh * 0.015; // couronne de botaniques
      ctx.beginPath(); ctx.ellipse(x + w / 2, y + hh * 0.36, w * 0.17, hh * 0.18, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#2f5fa8'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + hh * 0.36, w * 0.09, hh * 0.1, 0, 0, Math.PI * 2); ctx.fill();
      label(ctx, 'BOMBAY', x + w / 2, y + hh * 0.66, w * 0.6, hh * 0.11, '#2f5fa8', { spacing: 0.2 });
      label(ctx, 'LONDON DRY GIN', x + w / 2, y + hh * 0.8, w * 0.6, hh * 0.06, '#5a6470', { font: SANS });
    } }],
  },
  // Bourbon : bouteille à épaules carrées, whiskey ambré, étiquette noire et crème, bouchon liège
  B07: {
    p: [[0, .16], [.62, .16], [.67, .13], [.73, .055], [1, .055]], sharp: false, glass: '#f0ece4', tint: .1, liquid: '#b4661e', fill: .8,
    cap: { kind: 'cork', color: '#1a1412' },
    labels: [{ y0: .1, y1: .5, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#1c1816'; ctx.fillRect(x, y, w, hh);
      ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = hh * 0.02; ctx.strokeRect(x + w * 0.08, y + hh * 0.06, w * 0.84, hh * 0.88);
      ctx.fillStyle = '#c9a24a';
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? hh * 0.04 : hh * 0.09; ctx.lineTo(x + w / 2 + Math.cos(a) * r, y + hh * 0.24 + Math.sin(a) * r); } ctx.fill();
      label(ctx, 'BOURBON', x + w / 2, y + hh * 0.5, w * 0.8, hh * 0.15, '#efe3c4');
      label(ctx, 'KENTUCKY STRAIGHT', x + w / 2, y + hh * 0.68, w * 0.8, hh * 0.06, '#c9a24a', { font: SANS });
      label(ctx, 'WHISKEY', x + w / 2, y + hh * 0.8, w * 0.6, hh * 0.06, '#efe3c4', { font: SANS, spacing: 0.3 });
    } }],
  },
  // Whisky écossais : longue épaule tombante, verre légèrement vert, étiquette crème au bandeau tartan et cerf
  B08: {
    p: [[0, .15], [.54, .15], [.68, .095], [.78, .05], [1, .05]], glass: '#4a6a3a', tint: .38, liquid: '#c88a34', fill: .82,
    cap: { kind: 'cork', color: '#2a1e18' },
    labels: [{ y0: .1, y1: .46, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#efe6cc'; ctx.fillRect(x, y, w, hh);
      for (let i = 0; i < w; i += hh * 0.06) { ctx.fillStyle = (Math.floor(i / (hh * 0.06)) % 3 === 0) ? '#2e5a3a' : (Math.floor(i / (hh * 0.06)) % 3 === 1 ? '#8a1f2a' : '#1e2a4a'); ctx.fillRect(x + i, y, hh * 0.06, hh * 0.14); }
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y + hh * 0.05, w, hh * 0.02);
      motif.stag(ctx, x + w / 2, y + hh * 0.42, hh * 0.32, '#5a3a22');
      label(ctx, 'SINGLE MALT', x + w / 2, y + hh * 0.68, w * 0.8, hh * 0.1, '#2a1e18');
      label(ctx, 'SCOTCH WHISKY · 12 ANS', x + w / 2, y + hh * 0.83, w * 0.82, hh * 0.055, '#8a1f2a', { font: SANS });
    } }],
  },
  // Louis XIII : carafe en cristal, plate et ronde, cannelures rayonnantes, col doré, bouchon fleur de lys
  B09: {
    p: [[0, .1], [.04, .18], [.18, .255], [.36, .265], [.5, .22], [.6, .13], [.65, .065], [.72, .055], [.78, .055]], glass: '#fff6e8', tint: .1, liquid: '#a8561a', fill: .6, crystal: true,
    cap: { kind: 'fleurDeLys' },
    decor(ctx, cx, baseY, h) {
      // Cannelures du cristal qui rayonnent depuis le bas
      ctx.strokeStyle = 'rgba(255,240,210,.45)'; ctx.lineWidth = h * 0.008;
      for (let i = -7; i <= 7; i++) {
        ctx.beginPath(); ctx.moveTo(cx + i * h * 0.012, baseY - h * 0.02);
        ctx.quadraticCurveTo(cx + i * h * 0.05, baseY - h * 0.3, cx + i * h * 0.02, baseY - h * 0.58); ctx.stroke();
      }
      // Collier doré à la base du col
      ctx.fillStyle = '#d4af37'; ctx.fillRect(cx - h * 0.065, baseY - h * 0.665, h * 0.13, h * 0.025);
      ctx.fillStyle = '#f2d878'; ctx.fillRect(cx - h * 0.065, baseY - h * 0.665, h * 0.13, h * 0.007);
    },
  },
  // Darroze : bas-armagnac — bouteille droite, armagnac acajou, haute étiquette blanche à l'âge écrit à la main
  B10: {
    p: [[0, .14], [.66, .14], [.74, .1], [.8, .05], [1, .05]], glass: '#f2eee6', tint: .1, liquid: '#8a4418', fill: .82,
    cap: { kind: 'cork', color: '#141010' },
    labels: [{ y0: .12, y1: .6, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#f7f4ec'; ctx.fillRect(x, y, w, hh);
      ctx.strokeStyle = '#1a1414'; ctx.lineWidth = hh * 0.012; ctx.strokeRect(x + w * 0.1, y + hh * 0.05, w * 0.8, hh * 0.9);
      label(ctx, 'DARROZE', x + w / 2, y + hh * 0.22, w * 0.72, hh * 0.1, '#1a1414', { spacing: 0.3 });
      ctx.fillStyle = '#1a1414'; ctx.fillRect(x + w * 0.3, y + hh * 0.3, w * 0.4, hh * 0.006);
      label(ctx, 'BAS-ARMAGNAC', x + w / 2, y + hh * 0.38, w * 0.7, hh * 0.05, '#6e1a26', { font: SANS });
      label(ctx, '20 ans', x + w / 2, y + hh * 0.6, w * 0.7, hh * 0.13, '#6a3a1a', { font: '"Snell Roundhand", "Brush Script MT", cursive', weight: 400 });
      label(ctx, 'Les Grands Assemblages', x + w / 2, y + hh * 0.8, w * 0.72, hh * 0.05, '#3a2a2a', { weight: 500 });
    } }],
  },
  // Ruinart Blanc de Blancs : bouteille « ampoule » du XVIIIᵉ, ventrue, verre clair, champagne doré, coiffe blanche
  B11: {
    p: [[0, .16], [.12, .195], [.36, .2], [.52, .15], [.64, .075], [.72, .05], [.86, .055], [1, .06]], glass: '#f4f2e6', tint: .12, liquid: '#e8d690', fill: .72, bubbles: true,
    cap: { kind: 'champagne', color: '#f2ece0', trim: '#c9a24a', from: .7 },
    labels: [{ y0: .2, y1: .4, inset: .18, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#f7f2e4'; ctx.beginPath(); ctx.roundRect(x, y, w, hh, hh * 0.15); ctx.fill();
      ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = hh * 0.03; ctx.stroke();
      label(ctx, 'RUINART', x + w / 2, y + hh * 0.42, w * 0.8, hh * 0.24, '#1a1414', { spacing: 0.2 });
      label(ctx, 'BLANC DE BLANCS', x + w / 2, y + hh * 0.72, w * 0.8, hh * 0.11, '#9a7a2a', { font: SANS });
    } }],
  },
  // Tariquet : côtes-de-gascogne blanc — bouteille bordelaise en verre vert clair, étiquette blanche au château
  B12: {
    p: [[0, .135], [.64, .135], [.71, .11], [.78, .05], [1, .048]], glass: '#a8c46a', tint: .45, liquid: '#ece6a8', fill: .82,
    cap: { kind: 'screw', color: '#e8e2d0', band: '#2a4a8a' },
    labels: [{ y0: .1, y1: .5, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#fbf9f2'; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = '#2a4a8a'; ctx.fillRect(x, y + hh * 0.78, w, hh * 0.08);
      // Silhouette de château
      ctx.fillStyle = '#5a6a7a';
      const cx = x + w / 2, by = y + hh * 0.42;
      ctx.fillRect(cx - w * 0.22, by - hh * 0.12, w * 0.44, hh * 0.12);
      ctx.fillRect(cx - w * 0.26, by - hh * 0.2, w * 0.08, hh * 0.2); ctx.fillRect(cx + w * 0.18, by - hh * 0.2, w * 0.08, hh * 0.2);
      ctx.beginPath(); ctx.moveTo(cx - w * 0.27, by - hh * 0.2); ctx.lineTo(cx - w * 0.22, by - hh * 0.28); ctx.lineTo(cx - w * 0.17, by - hh * 0.2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + w * 0.17, by - hh * 0.2); ctx.lineTo(cx + w * 0.22, by - hh * 0.28); ctx.lineTo(cx + w * 0.27, by - hh * 0.2); ctx.fill();
      label(ctx, 'TARIQUET', x + w / 2, y + hh * 0.58, w * 0.82, hh * 0.13, '#2a4a8a', { spacing: 0.2 });
      label(ctx, 'Côtes de Gascogne', x + w / 2, y + hh * 0.7, w * 0.8, hh * 0.06, '#5a6a7a', { weight: 500 });
    } }],
  },
  // Bourgogne rouge : bouteille bourguignonne (épaules tombantes), verre vert sombre, coiffe bordeaux
  B13: {
    p: [[0, .155], [.4, .155], [.62, .085], [.72, .048], [1, .047]], glass: '#24321c', tint: .86, liquid: '#4a0e1c', fill: .82,
    cap: { kind: 'foil', color: '#6e1a26', from: .78 },
    labels: [{ y0: .1, y1: .38, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#f2ead6'; ctx.fillRect(x, y, w, hh);
      ctx.strokeStyle = '#6e1a26'; ctx.lineWidth = hh * 0.02; ctx.strokeRect(x + w * 0.08, y + hh * 0.08, w * 0.84, hh * 0.84);
      motif.grapes(ctx, x + w / 2, y + hh * 0.28, hh * 0.24, '#6e1a26');
      label(ctx, 'BOURGOGNE', x + w / 2, y + hh * 0.66, w * 0.78, hh * 0.13, '#1a1414', { spacing: 0.15 });
      label(ctx, 'Pinot Noir', x + w / 2, y + hh * 0.81, w * 0.6, hh * 0.08, '#6e1a26', { weight: 500 });
    } }],
  },
  // Prosecco Riccadonna : bouteille de mousseux en verre vert, coiffe bleu nuit et or, étiquette crème
  B14: {
    p: [[0, .155], [.42, .155], [.64, .07], [.72, .05], [.88, .052], [1, .055]], glass: '#2e5a2a', tint: .7, liquid: '#e9e3a0', fill: .78,
    cap: { kind: 'champagne', color: '#1a2a5a', trim: '#d4af37', from: .68 },
    labels: [{ y0: .12, y1: .36, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#f6f1e2'; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = '#1a2a5a'; ctx.fillRect(x, y, w, hh * 0.18); ctx.fillRect(x, y + hh * 0.86, w, hh * 0.14);
      label(ctx, 'RICCADONNA', x + w / 2, y + hh * 0.45, w * 0.82, hh * 0.15, '#1a2a5a', { spacing: 0.15 });
      label(ctx, 'PROSECCO', x + w / 2, y + hh * 0.68, w * 0.6, hh * 0.12, '#b8902a', { font: SANS, spacing: 0.25 });
    } }],
  },
  // Heineken : bouteille de bière en verre vert, étiquette ovale blanc-argent, bandeau vert, capsule
  B15: {
    p: [[0, .12], [.5, .12], [.62, .075], [.7, .043], [.97, .043], [1, .047]], glass: '#2e7a36', tint: .65, liquid: '#d6a820', fill: .85,
    cap: { kind: 'crown', color: '#c8ccd2' },
    labels: [
      { y0: .1, y1: .44, inset: .02, draw(ctx, x, y, w, hh) {
        ctx.fillStyle = '#f2f4f0'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + hh / 2, w * 0.48, hh * 0.48, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2a7a3a'; ctx.lineWidth = hh * 0.03; ctx.stroke();
        ctx.fillStyle = '#1e6a2e'; ctx.fillRect(x, y + hh * 0.42, w, hh * 0.18);
        label(ctx, 'HEINEKEN', x + w / 2, y + hh * 0.51, w * 0.86, hh * 0.13, '#ffffff', { font: SANS, weight: 800 });
        ctx.fillStyle = '#c0281e'; ctx.beginPath(); ctx.arc(x + w / 2, y + hh * 0.26, hh * 0.05, 0, Math.PI * 2); ctx.fill();
        label(ctx, 'LAGER BEER', x + w / 2, y + hh * 0.74, w * 0.5, hh * 0.06, '#2a7a3a', { font: SANS });
      } },
      { y0: .74, y1: .86, draw(ctx, x, y, w, hh) { // collerette
        ctx.fillStyle = '#e8eae6'; ctx.fillRect(x, y, w, hh);
        ctx.fillStyle = '#c0281e'; ctx.fillRect(x, y + hh * 0.4, w, hh * 0.2);
      } },
    ],
  },
  // Leblon : cachaça — bouteille élancée à fond épais (inspirée du modèle Ariane de Saverglass), palette citron vert et crème
  B16: {
    p: [[0, .128], [.05, .128], [.6, .138], [.7, .1], [.79, .05], [1, .05]], glass: '#f0f4ea', tint: .1, liquid: '#f2f4e2', fill: .84, clearLiquid: true, thickBase: .08,
    cap: { kind: 'cork', color: '#4e7a2a' },
    labels: [{ y0: .16, y1: .5, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#f2ecd6'; ctx.fillRect(x, y, w, hh);
      motif.mountains(ctx, x, y + hh * 0.42, w, hh * 0.3, '#5a8a3a');
      ctx.fillStyle = '#a8c84a'; ctx.fillRect(x, y + hh * 0.42, w, hh * 0.03);
      label(ctx, 'LEBLON', x + w / 2, y + hh * 0.6, w * 0.8, hh * 0.15, '#2e4a1e', { spacing: 0.3 });
      label(ctx, 'CACHAÇA', x + w / 2, y + hh * 0.77, w * 0.6, hh * 0.07, '#5a8a3a', { font: SANS, spacing: 0.3 });
    } }],
  },
  // Kahlúa : liqueur de café — bouteille trapue et large, liquide presque noir, étiquette jaune aux arcades
  B17: {
    p: [[0, .19], [.48, .19], [.6, .13], [.68, .06], [1, .058]], glass: '#f0ece4', tint: .1, liquid: '#24120a', fill: .86,
    cap: { kind: 'screw', color: '#8a1e1a', band: '#d4af37' },
    labels: [{ y0: .1, y1: .44, draw(ctx, x, y, w, hh) {
      const g = ctx.createLinearGradient(0, y, 0, y + hh); g.addColorStop(0, '#f0cf5a'); g.addColorStop(1, '#d8a83a');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, hh);
      motif.arches(ctx, x + w * 0.15, y + hh * 0.48, w * 0.7, hh * 0.38, '#5a2a14');
      label(ctx, 'KAHLÚA', x + w / 2, y + hh * 0.68, w * 0.8, hh * 0.17, '#2a1408');
      label(ctx, 'COFFEE LIQUEUR', x + w / 2, y + hh * 0.85, w * 0.7, hh * 0.06, '#5a2a14', { font: SANS });
    } }],
  },
  // Get 27 : liqueur de menthe — verre clair qui laisse voir le vert émeraude, étiquette blanche au grand « 27 »
  B18: {
    p: [[0, .115], [.08, .125], [.6, .15], [.69, .11], [.78, .05], [1, .05]], glass: '#eef4f0', tint: .08, liquid: '#159a4a', fill: .86,
    cap: { kind: 'screw', color: '#f2f2ee', band: '#1a1a1a' },
    labels: [{ y0: .2, y1: .5, inset: .1, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#fbfbf8'; ctx.beginPath(); ctx.roundRect(x, y, w, hh, hh * 0.06); ctx.fill();
      label(ctx, 'GET', x + w / 2, y + hh * 0.2, w * 0.4, hh * 0.12, '#1a1a1a', { font: SANS, weight: 800, spacing: 0.3 });
      label(ctx, '27', x + w / 2, y + hh * 0.52, w * 0.8, hh * 0.42, '#1a1a1a', { font: SANS, weight: 800 });
      motif.leaf(ctx, x + w * 0.75, y + hh * 0.82, hh * 0.2, '#159a4a');
    } }],
  },
  // Floc de Gascogne : vin de liqueur — verre clair, liquide doré, coiffe rouge, étiquette crème à la rosette
  B19: {
    p: [[0, .14], [.6, .14], [.69, .1], [.77, .048], [1, .047]], glass: '#f2eee6', tint: .1, liquid: '#d9982e', fill: .82,
    cap: { kind: 'foil', color: '#a8221e', from: .8 },
    labels: [{ y0: .1, y1: .46, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#f6efdc'; ctx.fillRect(x, y, w, hh);
      motif.rose(ctx, x + w / 2, y + hh * 0.3, hh * 0.3, '#b3261e');
      label(ctx, 'FLOC', x + w / 2, y + hh * 0.6, w * 0.6, hh * 0.15, '#b3261e', { spacing: 0.3 });
      label(ctx, 'DE GASCOGNE', x + w / 2, y + hh * 0.74, w * 0.8, hh * 0.07, '#3a2a1a', { font: SANS, spacing: 0.2 });
      label(ctx, 'Blanc', x + w / 2, y + hh * 0.86, w * 0.4, hh * 0.07, '#8a6a2a', { weight: 500 });
    } }],
  },
  // Cidre Loïc Raison : cidre breton — bouteille type champagne en verre brun, muselet, coiffe rouge, pomme sur l'étiquette
  B20: {
    p: [[0, .155], [.4, .155], [.63, .07], [.71, .05], [.88, .052], [1, .055]], glass: '#6a5a24', tint: .55, liquid: '#e2a84a', fill: .76,
    cap: { kind: 'champagne', color: '#b3261e', trim: '#d4af37', from: .7 },
    labels: [{ y0: .1, y1: .38, draw(ctx, x, y, w, hh) {
      ctx.fillStyle = '#fbf8ee'; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = '#2e6a2e'; ctx.fillRect(x, y + hh * 0.86, w, hh * 0.14);
      motif.apple(ctx, x + w / 2, y + hh * 0.32, hh * 0.32, '#c0281e', '#3e7a32');
      label(ctx, 'LOÏC RAISON', x + w / 2, y + hh * 0.62, w * 0.82, hh * 0.13, '#b3261e');
      label(ctx, 'CIDRE BRUT', x + w / 2, y + hh * 0.77, w * 0.6, hh * 0.08, '#2e6a2e', { font: SANS, spacing: 0.2 });
    } }],
  },
};

// ---------- Bouchages ----------
function drawCap(ctx, spec, cx, topY, neckW, h, pts, baseY) {
  const c = spec.cap ?? { kind: 'screw', color: '#888' };
  const metal = (x, w, y, hh, col, trim) => {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, shade(col, -0.35)); g.addColorStop(0.35, shade(col, 0.25)); g.addColorStop(0.6, col); g.addColorStop(1, shade(col, -0.4));
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, Math.max(0, hh), Math.max(0, Math.min(w, hh) * 0.15)); ctx.fill();
    if (trim) { ctx.fillStyle = trim; ctx.fillRect(x, y + hh * 0.78, w, hh * 0.08); }
  };
  const w = neckW * 2.25;
  switch (c.kind) {
    case 'screw': {
      metal(cx - w / 2, w, topY - h * 0.075, h * 0.09, c.color, c.band);
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = h * 0.004;
      for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(cx - w / 2 + (w * i) / 6, topY - h * 0.07); ctx.lineTo(cx - w / 2 + (w * i) / 6, topY - h * 0.01); ctx.stroke(); }
      break;
    }
    case 'cork': {
      // Bouchon à tête : liège visible sous une tête en bois/plastique
      ctx.fillStyle = '#c8a070'; ctx.fillRect(cx - neckW * 0.85, topY - h * 0.03, neckW * 1.7, h * 0.035);
      metal(cx - w * 0.6, w * 1.2, topY - h * 0.095, h * 0.07, c.color);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(cx - w * 0.5, topY - h * 0.09, w, h * 0.012);
      break;
    }
    case 'foil': {
      const from = baseY - (c.from ?? 0.8) * h;
      ctx.save();
      profilePath(ctx, pts, cx, baseY, h); ctx.clip();
      metal(cx - neckW * 1.6, neckW * 3.2, topY, from - topY + 1, c.color);
      ctx.restore();
      metal(cx - neckW * 1.12, neckW * 2.24, topY - h * 0.012, h * 0.02, c.color);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(cx - neckW * 1.3, from, neckW * 2.6, h * 0.006);
      break;
    }
    case 'champagne': {
      const from = baseY - (c.from ?? 0.7) * h;
      ctx.save();
      profilePath(ctx, pts, cx, baseY, h); ctx.clip();
      metal(cx - widthAt(pts, c.from ?? 0.7) * h * 1.1, widthAt(pts, c.from ?? 0.7) * h * 2.2, topY, from - topY + 1, c.color);
      if (c.trim) { ctx.fillStyle = c.trim; ctx.fillRect(cx - h * 0.2, from - h * 0.03, h * 0.4, h * 0.012); }
      ctx.restore();
      // Muselet et capsule
      metal(cx - neckW * 1.15, neckW * 2.3, topY - h * 0.04, h * 0.045, c.color);
      ctx.strokeStyle = '#d8dce0'; ctx.lineWidth = h * 0.005;
      ctx.beginPath(); ctx.moveTo(cx - neckW * 1.1, topY + h * 0.04); ctx.lineTo(cx - neckW * 0.3, topY - h * 0.035); ctx.moveTo(cx + neckW * 1.1, topY + h * 0.04); ctx.lineTo(cx + neckW * 0.3, topY - h * 0.035); ctx.stroke();
      ctx.fillStyle = '#e0e4e8'; ctx.beginPath(); ctx.ellipse(cx, topY - h * 0.04, neckW * 0.8, h * 0.012, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'crown': {
      metal(cx - neckW * 1.15, neckW * 2.3, topY - h * 0.03, h * 0.035, c.color);
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = h * 0.003;
      for (let i = 0; i < 6; i++) { const x = cx - neckW * 1.1 + i * neckW * 0.44; ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x, topY + h * 0.006); ctx.stroke(); }
      break;
    }
    case 'fleurDeLys': {
      // Bouchon en cristal en forme de fleur de lys
      const y = topY - h * 0.02, s = h * 0.13;
      const g = ctx.createLinearGradient(cx - s, 0, cx + s, 0);
      g.addColorStop(0, 'rgba(230,220,200,.85)'); g.addColorStop(0.5, 'rgba(255,252,240,.95)'); g.addColorStop(1, 'rgba(200,190,170,.85)');
      ctx.fillStyle = g; ctx.strokeStyle = 'rgba(140,110,60,.6)'; ctx.lineWidth = h * 0.004;
      ctx.beginPath();
      ctx.moveTo(cx, y - s * 1.5);
      ctx.bezierCurveTo(cx + s * 0.35, y - s * 1.1, cx + s * 0.25, y - s * 0.6, cx + s * 0.1, y - s * 0.35);
      ctx.bezierCurveTo(cx + s * 0.8, y - s * 1.0, cx + s * 1.0, y - s * 0.3, cx + s * 0.55, y - s * 0.15);
      ctx.lineTo(cx + s * 0.25, y);
      ctx.lineTo(cx - s * 0.25, y);
      ctx.lineTo(cx - s * 0.55, y - s * 0.15);
      ctx.bezierCurveTo(cx - s * 1.0, y - s * 0.3, cx - s * 0.8, y - s * 1.0, cx - s * 0.1, y - s * 0.35);
      ctx.bezierCurveTo(cx - s * 0.25, y - s * 0.6, cx - s * 0.35, y - s * 1.1, cx, y - s * 1.5);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d4af37'; ctx.fillRect(cx - s * 0.35, y - s * 0.22, s * 0.7, s * 0.1);
      break;
    }
    case 'claseAzul': {
      // Haut bouchon en céramique peinte, bague argentée
      const s = h * 0.15;
      ctx.fillStyle = '#c8ccd2'; ctx.fillRect(cx - neckW * 1.2, topY - h * 0.02, neckW * 2.4, h * 0.03);
      const g = ctx.createLinearGradient(cx - s * 0.4, 0, cx + s * 0.4, 0);
      g.addColorStop(0, '#d8d4cc'); g.addColorStop(0.4, '#faf8f4'); g.addColorStop(1, '#cfcac0');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(cx - neckW, topY - h * 0.02); ctx.quadraticCurveTo(cx - s * 0.5, topY - s * 0.6, cx, topY - s * 1.2); ctx.quadraticCurveTo(cx + s * 0.5, topY - s * 0.6, cx + neckW, topY - h * 0.02); ctx.fill();
      ctx.strokeStyle = '#1d3f8a'; ctx.lineWidth = h * 0.006;
      ctx.beginPath(); ctx.arc(cx, topY - s * 0.55, s * 0.18, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#c8ccd2'; ctx.beginPath(); ctx.arc(cx, topY - s * 1.2, s * 0.08, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default:
  }
}

// ---------- Rendu d'une bouteille ----------
export function drawBottleSprite(ctx, bottleId, cx, baseY, h) {
  const spec = BOTTLES[bottleId];
  if (!spec) return;
  const pts = spec.p;
  const topY = baseY - pts[pts.length - 1][0] * h;
  const bodyW = Math.max(...pts.map(([, w]) => w)) * h;
  ctx.save();

  // Ombre portée
  const sh = ctx.createRadialGradient(cx, baseY, 0, cx, baseY, bodyW * 1.4);
  sh.addColorStop(0, 'rgba(0,0,0,.32)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(cx, baseY, bodyW * 1.4, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();

  profilePath(ctx, pts, cx, baseY, h, spec.sharp);
  ctx.save();
  ctx.clip();
  const x0 = cx - bodyW - 2, x1 = cx + bodyW + 2;

  if (spec.ceramic) {
    // Céramique émaillée : opaque, brillante
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, shade(spec.ceramic, -0.25)); g.addColorStop(0.32, spec.ceramic); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, shade(spec.ceramic, -0.3));
    ctx.fillStyle = g; ctx.fillRect(x0, topY - 2, x1 - x0, baseY - topY + 4);
    spec.paint?.(ctx, cx, baseY, h, pts);
  } else {
    // Liquide (avec ombres latérales, plus sombre en bas)
    const liqTop = baseY - spec.fill * h;
    const lg = ctx.createLinearGradient(x0, 0, x1, 0);
    const lc = spec.liquid;
    lg.addColorStop(0, shade(lc, -0.45)); lg.addColorStop(0.3, spec.clearLiquid ? rgba(lc, 0.35) : lc); lg.addColorStop(0.55, spec.clearLiquid ? rgba(lc, 0.2) : shade(lc, 0.12)); lg.addColorStop(1, shade(lc, -0.55));
    ctx.fillStyle = lg; ctx.fillRect(x0, liqTop, x1 - x0, baseY - liqTop + 2);
    const vg = ctx.createLinearGradient(0, liqTop, 0, baseY);
    vg.addColorStop(0, 'rgba(255,255,255,.08)'); vg.addColorStop(1, 'rgba(0,0,0,.28)');
    ctx.fillStyle = vg; ctx.fillRect(x0, liqTop, x1 - x0, baseY - liqTop + 2);
    // Ménisque
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.beginPath(); ctx.ellipse(cx, liqTop, widthAt(pts, spec.fill) * h * 0.92, h * 0.01, 0, 0, Math.PI * 2); ctx.fill();
    if (spec.bubbles) {
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 14; i++) { const by = baseY - ((i * 37) % 100) / 100 * spec.fill * h; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.1) * bodyW * 0.6, by, h * 0.006, 0, Math.PI * 2); ctx.fill(); }
    }
    // Teinte du verre
    ctx.fillStyle = rgba(spec.glass, spec.tint);
    ctx.fillRect(x0, topY - 2, x1 - x0, baseY - topY + 4);
    // Épaisseur du verre sur les bords
    const eg = ctx.createLinearGradient(x0, 0, x1, 0);
    eg.addColorStop(0, rgba(spec.glass, 0.75)); eg.addColorStop(0.12, 'rgba(0,0,0,0)'); eg.addColorStop(0.88, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = eg; ctx.fillRect(x0, topY - 2, x1 - x0, baseY - topY + 4);
    // Fond épais
    const tb = (spec.thickBase ?? 0.035) * h;
    const bg = ctx.createLinearGradient(0, baseY - tb, 0, baseY);
    bg.addColorStop(0, rgba(spec.glass, 0.25)); bg.addColorStop(1, 'rgba(255,255,255,.45)');
    ctx.fillStyle = bg; ctx.fillRect(x0, baseY - tb, x1 - x0, tb);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(cx, baseY - tb, bodyW * 0.85, h * 0.008, 0, 0, Math.PI * 2); ctx.fill();
  }
  spec.decor?.(ctx, cx, baseY, h, pts);

  // Étiquettes : enroulées autour du verre (ombrage cylindrique)
  for (const L of spec.labels ?? []) {
    const ly = baseY - L.y1 * h, lh = (L.y1 - L.y0) * h;
    const lw = Math.min(widthAt(pts, L.y0), widthAt(pts, L.y1)) * h * 2;
    const inset = (L.inset ?? 0) * lw;
    ctx.save();
    L.draw(ctx, cx - lw / 2 + inset, ly, lw - inset * 2, lh);
    ctx.restore();
    const cg = ctx.createLinearGradient(cx - lw / 2, 0, cx + lw / 2, 0);
    cg.addColorStop(0, 'rgba(0,0,0,.42)'); cg.addColorStop(0.28, 'rgba(0,0,0,0)'); cg.addColorStop(0.7, 'rgba(0,0,0,0)'); cg.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = cg; ctx.fillRect(cx - lw / 2 + inset, ly, lw - inset * 2, lh);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(cx - lw / 2 + inset, ly + lh, lw - inset * 2, h * 0.004);
  }

  // Reflets de lumière : long trait à gauche, liseré à droite
  const hl = ctx.createLinearGradient(cx - bodyW * 0.75, 0, cx - bodyW * 0.35, 0);
  hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(0.5, `rgba(255,255,255,${spec.ceramic ? 0.3 : 0.5})`); hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl; ctx.fillRect(cx - bodyW * 0.75, topY + h * 0.05, bodyW * 0.4, (baseY - topY) * 0.86);
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.fillRect(cx + bodyW * 0.7, baseY - h * 0.55, bodyW * 0.08, h * 0.4);
  ctx.restore();

  // Contour
  profilePath(ctx, pts, cx, baseY, h, spec.sharp);
  ctx.strokeStyle = spec.ceramic ? 'rgba(80,80,100,.55)' : spec.crystal ? 'rgba(150,110,50,.55)' : `rgba(20,20,20,${0.35 + (spec.tint ?? 0) * 0.4})`;
  ctx.lineWidth = Math.max(0.5, h * 0.012);
  ctx.stroke();

  drawCap(ctx, spec, cx, topY, pts[pts.length - 1][1] * h, h, pts, baseY);
  ctx.restore();
}

// ---------- Verres à cocktail ----------
// Profils : [hauteur 0..1, demi-largeur] ; stem : hauteur du pied ; scale : hauteur relative du verre
const GLASSES = {
  pastis:    { p: [[0, .14], [1, .175]], base: .09, scale: .92 },
  highball:  { p: [[0, .155], [1, .165]], base: .06, scale: 1 },
  rocks:     { p: [[0, .3], [1, .33]], base: .13, scale: .7 },
  hurricane: { p: [[.12, .1], [.3, .18], [.5, .15], [.62, .12], [.85, .17], [1, .19]], stem: .12, foot: .16, scale: 1 },
  margarita: { p: [[.45, .03], [.55, .1], [.6, .13], [.64, .13], [.78, .3], [.86, .34]], stem: .45, foot: .17, scale: .9 },
  coupe:     { p: [[.52, .03], [.62, .18], [.72, .28], [.8, .31], [.84, .31]], stem: .52, foot: .17, scale: .85 },
  martini:   { p: [[.5, .015], [.98, .34]], stem: .5, foot: .17, scale: .92, sharp: true },
  mug:       { p: [[0, .2], [1, .215]], base: .04, scale: .74, copper: true },
  balloon:   { p: [[.34, .04], [.46, .22], [.64, .29], [.82, .26], [1, .21]], stem: .34, foot: .19, scale: 1 },
  flute:     { p: [[.4, .025], [.48, .085], [.88, .11], [1, .105]], stem: .4, foot: .15, scale: 1.04 },
  wine:      { p: [[.42, .035], [.55, .19], [.74, .205], [1, .16]], stem: .42, foot: .17, scale: .92 },
  beer:      { p: [[0, .12], [.08, .12], [.72, .18], [.9, .19], [1, .18]], base: .07, scale: 1 },
  bolee:     { p: [[0, .14], [.12, .22], [.55, .31], [.7, .33]], base: .05, scale: .62, ceramic: true },
};

// Recette visuelle de chaque cocktail
// c : couleur du liquide (c2 : couleur du fond pour un dégradé) ; fill : niveau ; cloudy : opaque ;
// ice : 'cubes' | 'crushed' | 'big' ; fizz : bulles ; foam : mousse ; rim : 'salt' | 'sugar' ; garnish : liste
const COCKTAILS = {
  C01: { glass: 'pastis', c: '#efe0a0', fill: .78, cloudy: .75, ice: 'cubes', garnish: [] },
  C02: { glass: 'pastis', c: '#f2e8cc', fill: .78, cloudy: .85, ice: 'cubes', garnish: [] },
  C03: { glass: 'pastis', c: '#a8d890', fill: .78, cloudy: .8, ice: 'cubes', garnish: [] },
  C04: { glass: 'pastis', c: '#f0a8a0', c2: '#d86a6a', fill: .78, cloudy: .8, ice: 'cubes', garnish: [] },
  C05: { glass: 'highball', c: '#e2f0cc', fill: .86, ice: 'crushed', fizz: true, garnish: ['mint', 'limeWedge', 'straw:#2e8a4a'] },
  C06: { glass: 'highball', c: '#efe8b8', fill: .88, ice: 'crushed', fizz: true, garnish: ['mint', 'limeWedge', 'straw:#d4af37'] },
  C07: { glass: 'hurricane', c: '#f8f0d4', fill: .86, cloudy: .95, garnish: ['pineapple', 'cherry', 'straw:#e8a020'] },
  C08: { glass: 'rocks', c: '#e8cf8a', fill: .38, garnish: ['limeDisc'] },
  C09: { glass: 'hurricane', c: '#f0a040', c2: '#c8402a', fill: .86, ice: 'cubes', garnish: ['orangeSlice', 'cherry', 'straw:#c0281e'] },
  C10: { glass: 'margarita', c: '#e4eaa0', fill: .9, cloudy: .4, rim: 'salt', garnish: ['limeWheel'] },
  C11: { glass: 'highball', c: '#f6b8a8', fill: .86, ice: 'cubes', fizz: true, rim: 'salt', garnish: ['grapefruitWedge'] },
  C12: { glass: 'highball', c: '#f6a838', c2: '#c8202a', fill: .86, ice: 'cubes', garnish: ['orangeSlice', 'cherry'] },
  C13: { glass: 'mug', c: '#e8dca0', fill: .86, ice: 'cubes', garnish: ['limeWedge', 'mint'] },
  C14: { glass: 'martini', c: '#e04a6a', fill: .86, garnish: ['orangeTwist'] },
  C15: { glass: 'balloon', c: '#eef6f6', fill: .8, ice: 'cubes', fizz: true, garnish: ['cucumber', 'limeWheel'] },
  C16: { glass: 'flute', c: '#efe4a8', fill: .86, fizz: true, garnish: ['lemonTwist'] },
  C17: { glass: 'rocks', c: '#b8661e', fill: .62, ice: 'big', garnish: ['orangeTwist', 'cherry'] },
  C18: { glass: 'rocks', c: '#e0b05a', fill: .66, ice: 'cubes', foam: '#f6f0dc', garnish: ['bitters', 'cherry'] },
  C19: { glass: 'coupe', c: '#8a2a1c', fill: .9, garnish: ['cherry'] },
  C20: { glass: 'rocks', c: '#d8a040', fill: .64, ice: 'big', garnish: ['ginger'] },
  C21: { glass: 'coupe', c: '#e0a040', fill: .9, rim: 'sugar', garnish: ['orangeTwist'] },
  C22: { glass: 'balloon', c: '#ecdcb8', fill: .8, ice: 'cubes', fizz: true, garnish: ['orangeTwist'] },
  C23: { glass: 'mug', c: '#d8b070', fill: .86, ice: 'cubes', garnish: ['limeWedge'] },
  C24: { glass: 'flute', c: '#b8243e', c2: '#7a1028', fill: .86, fizz: true, garnish: [] },
  C25: { glass: 'flute', c: '#f6a830', fill: .88, cloudy: .55, fizz: true, garnish: ['orangeSlice'] },
  C26: { glass: 'wine', c: '#b82444', fill: .72, garnish: [] },
  C27: { glass: 'wine', c: '#ece6a8', fill: .72, fizz: true, garnish: ['limeWheel'] },
  C28: { glass: 'wine', c: '#7a1428', fill: .76, ice: 'cubes', garnish: ['orangeSlice', 'fruit'] },
  C29: { glass: 'highball', c: '#3a0f1a', fill: .86, ice: 'cubes', fizz: true, garnish: ['lemonWheel'] },
  C30: { glass: 'balloon', c: '#f07a20', fill: .78, ice: 'cubes', fizz: true, garnish: ['orangeSlice', 'olive'] },
  C31: { glass: 'beer', c: '#f2d860', fill: .82, fizz: true, foam: '#fbf6e6', garnish: [] },
  C32: { glass: 'beer', c: '#e8706a', fill: .82, fizz: true, foam: '#fbefe8', garnish: [] },
  C33: { glass: 'beer', c: '#c87a1e', fill: .82, fizz: true, foam: '#f6ecd8', garnish: ['orangeTwist'] },
  C34: { glass: 'rocks', c: '#f0f4dc', fill: .78, ice: 'crushed', garnish: ['limeChunks'] },
  C35: { glass: 'rocks', c: '#5a3018', c2: '#ece0cc', layered: true, fill: .7, ice: 'cubes', garnish: [] },
  C36: { glass: 'martini', c: '#2a1408', fill: .82, foam: '#c8a070', garnish: ['beans'] },
  C37: { glass: 'rocks', c: '#22b05a', fill: .7, ice: 'crushed', garnish: ['mint'] },
  C38: { glass: 'highball', c: '#7ad08a', fill: .86, ice: 'cubes', fizz: true, garnish: ['mint', 'straw:#f2f2ee'] },
  C39: { glass: 'balloon', c: '#f0c070', fill: .78, ice: 'cubes', fizz: true, garnish: ['orangeTwist'] },
  C40: { glass: 'flute', c: '#f0d080', fill: .86, fizz: true, garnish: [] },
  C41: { glass: 'bolee', c: '#a02a4a', fill: .62, fizz: true, garnish: [] },
  C42: { glass: 'bolee', c: '#e0a040', fill: .62, fizz: true, garnish: ['appleSlice'] },
};

function glassPath(ctx, g, cx, baseY, h) {
  profilePath(ctx, g.p, cx, baseY, h, g.sharp);
}

/** Intérieur du verre (légèrement plus étroit que l'extérieur). */
function innerPts(g) {
  const p = g.p.map(([y, w]) => [y, Math.max(0.005, w * 0.88)]);
  if (g.base) p[0] = [g.base, p[0][1]];
  return p;
}

function drawGarnish(ctx, kind, cx, topY, topW, h, side = 1) {
  const r = h * 0.075;
  const x = cx + side * topW * 0.82, y = topY;
  const fruitWheel = (fx, fy, rad, rind, flesh, seg = 8) => {
    ctx.fillStyle = rind; ctx.beginPath(); ctx.arc(fx, fy, rad, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flesh; ctx.beginPath(); ctx.arc(fx, fy, rad * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.6); ctx.lineWidth = rad * 0.08;
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(a) * rad * 0.78, fy + Math.sin(a) * rad * 0.78); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(fx, fy, rad * 0.12, 0, Math.PI * 2); ctx.fill();
  };
  const wedge = (rind, flesh) => { // quartier posé sur le bord
    ctx.fillStyle = rind; ctx.beginPath(); ctx.arc(x, y, r * 1.1, Math.PI * 0.05, Math.PI * 0.95); ctx.closePath(); ctx.fill();
    ctx.fillStyle = flesh; ctx.beginPath(); ctx.arc(x, y + r * 0.05, r * 0.88, Math.PI * 0.08, Math.PI * 0.92); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = r * 0.08;
    for (let i = 1; i < 4; i++) { const a = Math.PI * (0.08 + i * 0.21); ctx.beginPath(); ctx.moveTo(x, y + r * 0.05); ctx.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); ctx.stroke(); }
  };
  const twist = (col) => {
    ctx.strokeStyle = col; ctx.lineWidth = r * 0.35; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 0.3, y - r * 0.2);
    for (let i = 0; i <= 12; i++) { const t = i / 12; ctx.lineTo(x + Math.sin(t * Math.PI * 3) * r * 0.5, y - r * 0.2 + t * r * 2); }
    ctx.stroke(); ctx.lineCap = 'butt';
  };
  if (kind.startsWith('straw:')) {
    const col = kind.split(':')[1];
    ctx.strokeStyle = col; ctx.lineWidth = h * 0.022; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx + topW * 0.15, topY + h * 0.4); ctx.lineTo(cx - topW * 0.35, topY - h * 0.2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = h * 0.006;
    ctx.beginPath(); ctx.moveTo(cx + topW * 0.12, topY + h * 0.36); ctx.lineTo(cx - topW * 0.34, topY - h * 0.18); ctx.stroke();
    ctx.lineCap = 'butt';
    return;
  }
  switch (kind) {
    case 'limeWedge': wedge('#3a8a2a', '#c8e88a'); break;
    case 'grapefruitWedge': wedge('#e0703a', '#f6a08a'); break;
    case 'limeWheel': fruitWheel(x, y, r, '#3a8a2a', '#c8e88a'); break;
    case 'lemonWheel': fruitWheel(x, y, r, '#e0c020', '#f8ec8a'); break;
    case 'orangeSlice': fruitWheel(x, y, r * 1.15, '#e07a10', '#fbbf5a'); break;
    case 'limeDisc': ctx.fillStyle = '#4a9a3a'; ctx.beginPath(); ctx.ellipse(cx + topW * 0.3, topY + h * 0.08, r * 0.6, r * 0.25, 0, 0, Math.PI * 2); ctx.fill(); break;
    case 'orangeTwist': twist('#e88a20'); break;
    case 'lemonTwist': twist('#e8cc30'); break;
    case 'cherry':
      ctx.strokeStyle = '#4a6a20'; ctx.lineWidth = h * 0.008;
      ctx.beginPath(); ctx.moveTo(cx - topW * 0.2, topY + r * 0.2); ctx.quadraticCurveTo(cx - topW * 0.05, topY - r * 1.6, cx + topW * 0.15, topY - r * 1.9); ctx.stroke();
      ctx.fillStyle = '#a80c24'; ctx.beginPath(); ctx.arc(cx - topW * 0.2, topY + r * 0.25, r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(cx - topW * 0.26, topY + r * 0.1, r * 0.15, 0, Math.PI * 2); ctx.fill();
      break;
    case 'mint':
      for (let i = 0; i < 5; i++) {
        const a = -2.4 + i * 0.35, lx = cx - topW * 0.2 + Math.cos(a) * r * 0.9, ly = topY - r * 0.4 + Math.sin(a) * r * 0.7;
        ctx.fillStyle = i % 2 ? '#3a9a46' : '#2e7a38';
        ctx.beginPath(); ctx.ellipse(lx, ly, r * 0.55, r * 0.3, a + 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.moveTo(lx - Math.cos(a + 1.6) * r * 0.4, ly - Math.sin(a + 1.6) * r * 0.4); ctx.lineTo(lx + Math.cos(a + 1.6) * r * 0.4, ly + Math.sin(a + 1.6) * r * 0.4); ctx.stroke();
      }
      break;
    case 'pineapple':
      ctx.fillStyle = '#f2d040'; ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.2); ctx.lineTo(x + r * 0.6, y - r * 0.8); ctx.lineTo(x + r, y + r * 0.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a07a20'; ctx.fillRect(x - r, y + r * 0.1, r * 2, r * 0.25);
      ctx.fillStyle = '#4a8a3a'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x + r * 0.6 + i * r * 0.15, y - r * 1.2, r * 0.12, r * 0.5, -0.3 + i * 0.3, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'cucumber': fruitWheel(cx + topW * 0.1, topY + h * 0.25, r * 0.8, '#2e6a2a', '#d8ecb0', 0); break;
    case 'olive': ctx.fillStyle = '#6a7a2a'; ctx.beginPath(); ctx.ellipse(cx + topW * 0.25, topY + h * 0.18, r * 0.45, r * 0.32, 0.3, 0, Math.PI * 2); ctx.fill(); break;
    case 'beans':
      ctx.fillStyle = '#2a1408';
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(cx + i * r * 0.8, topY + h * 0.012, r * 0.32, r * 0.2, 0, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'bitters':
      ctx.fillStyle = '#8a1a1a';
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(cx + i * r * 0.9, topY + h * 0.012, r * 0.14, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'ginger': ctx.fillStyle = '#e8c88a'; ctx.beginPath(); ctx.roundRect(cx + topW * 0.2, topY - r * 0.6, r * 0.9, r * 0.9, r * 0.2); ctx.fill(); break;
    case 'limeChunks':
      for (let i = 0; i < 3; i++) { ctx.fillStyle = '#4a9a3a'; ctx.beginPath(); ctx.arc(cx + (i - 1) * topW * 0.45, topY + h * 0.25 + (i % 2) * h * 0.08, r * 0.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#c8e88a'; ctx.beginPath(); ctx.arc(cx + (i - 1) * topW * 0.45 + r * 0.1, topY + h * 0.25 + (i % 2) * h * 0.08 - r * 0.05, r * 0.32, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'fruit':
      ctx.fillStyle = '#e07a10'; ctx.beginPath(); ctx.arc(cx - topW * 0.3, topY + h * 0.2, r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c0281e'; ctx.beginPath(); ctx.arc(cx + topW * 0.1, topY + h * 0.28, r * 0.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'appleSlice':
      ctx.fillStyle = '#f2e8c0'; ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.05, Math.PI * 0.95); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c0281e'; ctx.lineWidth = r * 0.18; ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
      break;
    default:
  }
}

export function drawCocktailSprite(ctx, cocktailId, cx, baseY, hIn) {
  const ck = COCKTAILS[cocktailId] ?? { glass: 'highball', c: '#e0a040', fill: .8, garnish: [] };
  const g = GLASSES[ck.glass];
  const h = hIn * g.scale;
  const topY = baseY - g.p[g.p.length - 1][0] * h;
  const topW = g.p[g.p.length - 1][1] * h;
  const maxW = Math.max(...g.p.map(([, w]) => w)) * h;
  const lw = Math.max(0.5, h * 0.012);
  ctx.save();

  // Ombre
  const sh = ctx.createRadialGradient(cx, baseY, 0, cx, baseY, Math.max(maxW, h * 0.2) * 1.3);
  sh.addColorStop(0, 'rgba(0,0,0,.3)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(cx, baseY, Math.max(maxW, h * 0.2) * 1.3, h * 0.045, 0, 0, Math.PI * 2); ctx.fill();

  // Pied et jambe des verres à pied
  if (g.stem) {
    const fg = ctx.createLinearGradient(cx - g.foot * h, 0, cx + g.foot * h, 0);
    fg.addColorStop(0, 'rgba(200,220,232,.75)'); fg.addColorStop(0.5, 'rgba(250,252,255,.9)'); fg.addColorStop(1, 'rgba(170,190,205,.75)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(cx, baseY - h * 0.012, g.foot * h, h * 0.03, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,110,130,.55)'; ctx.lineWidth = lw * 0.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - h * 0.014, baseY - h * 0.02); ctx.lineTo(cx - h * 0.01, baseY - h * g.stem); ctx.lineTo(cx + h * 0.01, baseY - h * g.stem); ctx.lineTo(cx + h * 0.014, baseY - h * 0.02); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Verre : intérieur légèrement teinté
  glassPath(ctx, g, cx, baseY, h);
  if (g.ceramic) {
    const cg = ctx.createLinearGradient(cx - maxW, 0, cx + maxW, 0);
    cg.addColorStop(0, '#c8bca4'); cg.addColorStop(0.4, '#f4eedc'); cg.addColorStop(1, '#b8ac94');
    ctx.fillStyle = cg; ctx.fill();
  } else if (g.copper) {
    const cg = ctx.createLinearGradient(cx - maxW, 0, cx + maxW, 0);
    cg.addColorStop(0, '#7a3a14'); cg.addColorStop(0.3, '#e8a06a'); cg.addColorStop(0.5, '#c87a42'); cg.addColorStop(1, '#6a2e10');
    ctx.fillStyle = cg; ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(225,238,245,.22)'; ctx.fill();
  }

  // Contenu (découpé à l'intérieur du verre)
  const inner = innerPts(g);
  const bottomFrac = g.stem ?? g.base ?? 0;
  const liqTopFrac = bottomFrac + (inner[inner.length - 1][0] - bottomFrac) * ck.fill;
  const liqTop = baseY - liqTopFrac * h;
  if (!g.copper && !g.ceramic) {
    ctx.save();
    profilePath(ctx, inner, cx, baseY, h, g.sharp); ctx.clip();
    const lg = ctx.createLinearGradient(0, liqTop, 0, baseY - bottomFrac * h);
    if (ck.layered) { lg.addColorStop(0, ck.c2); lg.addColorStop(0.35, ck.c2); lg.addColorStop(0.5, ck.c); lg.addColorStop(1, shade(ck.c, -0.2)); }
    else { lg.addColorStop(0, shade(ck.c, 0.1)); lg.addColorStop(1, ck.c2 ?? shade(ck.c, -0.22)); }
    ctx.globalAlpha = ck.cloudy ? 0.75 + ck.cloudy * 0.25 : 0.82;
    ctx.fillStyle = lg; ctx.fillRect(cx - maxW, liqTop, maxW * 2, baseY - liqTop);
    ctx.globalAlpha = 1;
    if (ck.layered) { // volute de crème
      ctx.strokeStyle = rgba(ck.c2, 0.8); ctx.lineWidth = h * 0.02;
      ctx.beginPath(); ctx.moveTo(cx - maxW * 0.6, liqTop + h * 0.16); ctx.bezierCurveTo(cx - maxW * 0.1, liqTop + h * 0.26, cx + maxW * 0.1, liqTop + h * 0.08, cx + maxW * 0.6, liqTop + h * 0.2); ctx.stroke();
    }
    // Glace
    const iw = innerPts(g)[inner.length - 1][1] * h;
    if (ck.ice === 'cubes' || ck.ice === 'big') {
      const big = ck.ice === 'big';
      const n = big ? 1 : 3;
      for (let i = 0; i < n; i++) {
        const s = big ? iw * 1.05 : h * 0.12;
        const ix = big ? cx : cx + (i - 1) * iw * 0.55, iy = liqTop + s * (big ? 0.55 : 0.4 + (i % 2) * 0.45);
        ctx.save(); ctx.translate(ix, iy); ctx.rotate(big ? 0.05 : (i - 1) * 0.35);
        ctx.fillStyle = 'rgba(240,250,255,.42)'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = lw * 0.7;
        ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.18); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(-s * 0.35, -s * 0.35, s * 0.25, s * 0.12);
        ctx.restore();
      }
    } else if (ck.ice === 'crushed') {
      for (let i = 0; i < 26; i++) {
        const ix = cx + Math.sin(i * 2.7) * iw * 0.9, iy = liqTop + ((i * 37) % 100) / 100 * (baseY - liqTop - bottomFrac * h) * 0.9;
        ctx.fillStyle = 'rgba(245,252,255,.6)';
        ctx.beginPath(); ctx.moveTo(ix, iy - h * 0.02); ctx.lineTo(ix + h * 0.022, iy); ctx.lineTo(ix + h * 0.005, iy + h * 0.02); ctx.lineTo(ix - h * 0.018, iy + h * 0.008); ctx.fill();
      }
      // Glace qui dépasse en dôme
      ctx.fillStyle = 'rgba(250,253,255,.85)';
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(cx + (i - 4) * iw * 0.22, liqTop - h * 0.01 + Math.abs(i - 4) * h * 0.006, h * 0.022, 0, Math.PI * 2); ctx.fill(); }
    }
    if (ck.fizz) {
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (let i = 0; i < 12; i++) { const by = liqTop + ((i * 53) % 100) / 100 * (baseY - liqTop - bottomFrac * h); ctx.beginPath(); ctx.arc(cx + Math.sin(i * 1.9) * iw * 0.7, by, h * 0.006, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }
  // Surface du liquide (ellipse)
  const surfW = widthAt(inner, liqTopFrac) * h;
  if (ck.foam) {
    const fg = ctx.createLinearGradient(0, liqTop - h * 0.06, 0, liqTop + h * 0.04);
    fg.addColorStop(0, '#ffffff'); fg.addColorStop(1, ck.foam);
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(cx, liqTop, surfW, h * 0.035, 0, 0, Math.PI * 2); ctx.fill();
    if (!g.copper && !g.ceramic) { ctx.fillRect(cx - surfW * 0.98, liqTop, surfW * 1.96, h * 0.05); }
  } else {
    ctx.fillStyle = shade(ck.c, 0.25);
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.ellipse(cx, liqTop, surfW, h * 0.025, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Reflets et contour du verre
  if (!g.copper && !g.ceramic) {
    ctx.save();
    glassPath(ctx, g, cx, baseY, h); ctx.clip();
    const hl = ctx.createLinearGradient(cx - maxW, 0, cx - maxW * 0.5, 0);
    hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(0.5, 'rgba(255,255,255,.5)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hl; ctx.fillRect(cx - maxW, topY, maxW * 0.5, h);
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(cx + maxW * 0.62, topY + h * 0.1, maxW * 0.1, h * 0.5);
    if (g.base) { // fond épais
      const bg = ctx.createLinearGradient(0, baseY - g.base * h, 0, baseY);
      bg.addColorStop(0, 'rgba(210,230,240,.25)'); bg.addColorStop(1, 'rgba(255,255,255,.6)');
      ctx.fillStyle = bg; ctx.fillRect(cx - maxW, baseY - g.base * h, maxW * 2, g.base * h);
    }
    ctx.restore();
  }
  if (g.copper) { // martelé et anse
    ctx.save(); glassPath(ctx, g, cx, baseY, h); ctx.clip();
    ctx.fillStyle = 'rgba(255,220,180,.25)';
    for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.3) * maxW * 0.9, topY + ((i * 41) % 100) / 100 * h * 0.9, h * 0.02, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = '#8a4a1e'; ctx.lineWidth = h * 0.04;
    ctx.beginPath(); ctx.arc(cx + maxW + h * 0.06, baseY - h * 0.5 * 1, h * 0.17, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  }
  if (g.ceramic) { // liseré bleu de bolée
    ctx.save(); glassPath(ctx, g, cx, baseY, h); ctx.clip();
    ctx.fillStyle = '#2a4a8a'; ctx.fillRect(cx - maxW, topY + h * 0.05, maxW * 2, h * 0.025);
    ctx.fillRect(cx - maxW, topY + h * 0.1, maxW * 2, h * 0.008);
    ctx.restore();
  }
  glassPath(ctx, g, cx, baseY, h);
  ctx.strokeStyle = g.copper ? '#5a2a0e' : g.ceramic ? 'rgba(90,80,60,.6)' : 'rgba(80,100,120,.7)';
  ctx.lineWidth = lw; ctx.stroke();
  // Bord du verre : ellipse supérieure
  ctx.strokeStyle = g.copper ? '#f0b080' : 'rgba(240,248,255,.85)';
  ctx.lineWidth = lw;
  ctx.beginPath(); ctx.ellipse(cx, topY, topW, h * 0.022, 0, 0, Math.PI * 2); ctx.stroke();
  if (ck.rim) { // givrage sel / sucre
    ctx.strokeStyle = ck.rim === 'salt' ? 'rgba(250,250,250,.95)' : 'rgba(250,240,210,.95)';
    ctx.lineWidth = h * 0.03; ctx.setLineDash([h * 0.01, h * 0.006]);
    ctx.beginPath(); ctx.ellipse(cx, topY + h * 0.008, topW * 0.98, h * 0.022, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Garnitures
  ck.garnish.forEach((gk, i) => drawGarnish(ctx, gk, cx, topY, topW, h, i % 2 ? -1 : 1));
  ctx.restore();
}

// ---------- API ----------
/** Couleur du liquide d'une bouteille ou d'un cocktail (utilisée par les effets d'attaque). */
export { BOTTLES, GLASSES, COCKTAILS, widthAt, rgb as hexRgb };
export function liquidColor(speciesId) {
  return COCKTAILS[speciesId]?.c ?? BOTTLES[speciesId]?.liquid ?? (BOTTLES[speciesId]?.ceramic ? '#e8e4dc' : '#e0a040');
}

/** Point d'entrée (dessin vectoriel direct) : bouteille ou cocktail selon l'ID. */
export function drawCreatureSpriteDirect(ctx, speciesId, cx, baseY, h) {
  if (DB.cocktails?.[speciesId] || COCKTAILS[speciesId]) drawCocktailSprite(ctx, speciesId, cx, baseY, h * 0.85);
  else drawBottleSprite(ctx, speciesId, cx, baseY, h);
}
