// Illustrations détaillées de tous les objets : caddies, shakers, soins, 36 ingrédients, objets clés et badges.
// Chaque dessin est conçu dans une boîte de 32 × 32 unités centrée sur (0, 0), puis mis à l'échelle.
// Même principe que pour les bouteilles : formes, matières et couleurs réalistes, sans logo de marque.

const SANS = 'Inter, system-ui, sans-serif';
const SERIF = '"Playfair Display", Georgia, serif';

function rgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function shade(hex, f) {
  const c = rgb(hex).map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return `rgb(${c.join(',')})`;
}
function rgba(hex, a) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; }

// ---------- Briques de dessin ----------
function shadow(ctx, y = 14, w = 11) {
  const g = ctx.createRadialGradient(0, y, 0, 0, y, w);
  g.addColorStop(0, 'rgba(0,0,0,.32)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, y, w, 2.4, 0, 0, Math.PI * 2); ctx.fill();
}
function hGrad(ctx, x0, x1, col, dark = 0.35, light = 0.25) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, shade(col, -dark)); g.addColorStop(0.35, shade(col, light)); g.addColorStop(0.6, col); g.addColorStop(1, shade(col, -dark - 0.1));
  return g;
}
function shine(ctx, x, y, w, h, a = 0.45) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function text(ctx, str, x, y, size, color, font = SANS, weight = 800, maxW = 30) {
  let s = size;
  ctx.font = `${weight} ${s}px ${font}`;
  while (ctx.measureText(str).width > maxW && s > 1) { s *= 0.9; ctx.font = `${weight} ${s}px ${font}`; }
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
}

/** Petite bouteille générique (liqueurs, sirops, amers) avec étiquette. */
function smallBottle(ctx, o) {
  const { glass = '#e8eef0', tint = 0.12, liquid, fill = 0.8, w = 6, hgt = 22, neck = 2, shoulder = 0.62, square = false, labelCol, labelText, labelInk = '#222', cap = '#333', capH = 3, labelY = 0.15, labelH = 0.4 } = o;
  const base = 14, top = base - hgt;
  shadow(ctx, base, w + 3);
  const path = () => {
    ctx.beginPath();
    const sy = base - hgt * shoulder, ny = base - hgt * 0.8;
    ctx.moveTo(-w + (square ? 0.5 : 1.5), base); ctx.lineTo(w - (square ? 0.5 : 1.5), base);
    ctx.quadraticCurveTo(w, base, w, base - 1.5);
    ctx.lineTo(w, sy);
    if (square) ctx.lineTo(neck, ny); else ctx.quadraticCurveTo(w, ny, neck, ny);
    ctx.lineTo(neck, top); ctx.lineTo(-neck, top); ctx.lineTo(-neck, ny);
    if (square) ctx.lineTo(-w, sy); else ctx.quadraticCurveTo(-w, ny, -w, sy);
    ctx.lineTo(-w, base - 1.5); ctx.quadraticCurveTo(-w, base, -w + 1.5, base);
    ctx.closePath();
  };
  path(); ctx.save(); ctx.clip();
  if (liquid) {
    const ly = base - hgt * fill;
    ctx.fillStyle = hGrad(ctx, -w, w, liquid, 0.4, 0.1); ctx.fillRect(-w, ly, w * 2, base - ly);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-w, ly, w * 2, 0.5);
  }
  ctx.fillStyle = rgba(glass, tint); ctx.fillRect(-w, top, w * 2, hgt);
  if (labelCol) {
    const ly = base - hgt * (labelY + labelH);
    ctx.fillStyle = labelCol; ctx.fillRect(-w, ly, w * 2, hgt * labelH);
    if (labelText) text(ctx, labelText, 0, ly + hgt * labelH / 2, Math.min(4.5, hgt * labelH * 0.45), labelInk, SERIF, 700, w * 1.7);
    const cg = ctx.createLinearGradient(-w, 0, w, 0);
    cg.addColorStop(0, 'rgba(0,0,0,.35)'); cg.addColorStop(0.3, 'rgba(0,0,0,0)'); cg.addColorStop(0.75, 'rgba(0,0,0,0)'); cg.addColorStop(1, 'rgba(0,0,0,.4)');
    ctx.fillStyle = cg; ctx.fillRect(-w, ly, w * 2, hgt * labelH);
  }
  shine(ctx, -w * 0.8, top, w * 0.6, hgt);
  ctx.restore();
  path(); ctx.strokeStyle = 'rgba(30,30,30,.55)'; ctx.lineWidth = 0.6; ctx.stroke();
  ctx.fillStyle = hGrad(ctx, -neck - 0.6, neck + 0.6, cap); ctx.beginPath(); ctx.roundRect(-neck - 0.6, top - capH, neck * 2 + 1.2, capH + 0.5, 0.6); ctx.fill();
}

/** Canette de soda. */
function can(ctx, body, band, word) {
  shadow(ctx, 14, 9);
  ctx.fillStyle = hGrad(ctx, -7, 7, body, 0.45, 0.2);
  ctx.beginPath(); ctx.roundRect(-7, -9, 14, 23, 2); ctx.fill();
  ctx.fillStyle = hGrad(ctx, -6.5, 6.5, '#c8ccd2'); ctx.beginPath(); ctx.ellipse(0, -9, 6.6, 1.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.ellipse(0, -9.2, 2, 0.8, 0, 0, Math.PI * 2); ctx.fill();
  if (band) { ctx.fillStyle = band; ctx.fillRect(-7, 0, 14, 5); }
  if (word) text(ctx, word, 0, 2.6, 3.6, '#fff', SANS, 800, 12);
  shine(ctx, -5.5, -8, 4, 21, 0.5);
  ctx.fillStyle = hGrad(ctx, -7, 7, '#b8bcc2'); ctx.fillRect(-6.6, 12.6, 13.2, 1.4);
}

/** Brique de jus en carton. */
function carton(ctx, col, fruitFn, word) {
  shadow(ctx, 14, 10);
  // Face avant + côté + toit
  ctx.fillStyle = col; ctx.fillRect(-8, -6, 11, 20);
  ctx.fillStyle = shade(col, -0.25); ctx.beginPath(); ctx.moveTo(3, -6); ctx.lineTo(8, -8); ctx.lineTo(8, 12); ctx.lineTo(3, 14); ctx.fill();
  ctx.fillStyle = shade(col, 0.15); ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-5, -12); ctx.lineTo(6, -12); ctx.lineTo(8, -8); ctx.lineTo(3, -6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(col, -0.1); ctx.fillRect(-5, -14, 11, 2.2);
  ctx.fillStyle = '#f6f2e8'; ctx.beginPath(); ctx.roundRect(-7, -3, 9, 13, 1); ctx.fill();
  fruitFn?.(ctx, -2.5, 2.5, 3.6);
  if (word) text(ctx, word, -2.5, 8.2, 2.6, shade(col, -0.35), SANS, 800, 8.5);
  ctx.fillStyle = '#e8e4da'; ctx.beginPath(); ctx.ellipse(3.5, -10.5, 1.3, 0.8, 0, 0, Math.PI * 2); ctx.fill(); // bouchon
}

function citrusHalf(ctx, x, y, r, rind, flesh, seg = 9) {
  ctx.fillStyle = shade(rind, -0.15); ctx.beginPath(); ctx.ellipse(x, y + r * 0.2, r, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rind; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.88, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbf6e0'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.88, r * 0.77, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2 + 0.05, a1 = ((i + 1) / seg) * Math.PI * 2 - 0.05;
    ctx.fillStyle = i % 2 ? flesh : shade(flesh, 0.08);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.ellipse(x, y, r * 0.8, r * 0.7, 0, a0, a1); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.12, r * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.3, r * 0.2, r * 0.1, -0.5, 0, Math.PI * 2); ctx.fill();
}
function wholeFruit(ctx, x, y, rx, ry, col, leaf) {
  const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.4, 0.5, x, y, Math.max(rx, ry) * 1.1);
  g.addColorStop(0, shade(col, 0.35)); g.addColorStop(0.6, col); g.addColorStop(1, shade(col, -0.35));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.arc(x + Math.cos(i * 2.4) * rx * 0.6, y + Math.sin(i * 1.7) * ry * 0.6, 0.25, 0, Math.PI * 2); ctx.fill(); }
  if (leaf) { ctx.fillStyle = leaf; ctx.beginPath(); ctx.ellipse(x + rx * 0.4, y - ry * 1.05, rx * 0.45, ry * 0.18, -0.5, 0, Math.PI * 2); ctx.fill(); }
}
function mintSprig(ctx, x, y, s = 1) {
  ctx.strokeStyle = '#4a6a2a'; ctx.lineWidth = 0.8 * s; ctx.beginPath(); ctx.moveTo(x, y + 10 * s); ctx.quadraticCurveTo(x + 1 * s, y, x - 0.5 * s, y - 9 * s); ctx.stroke();
  const leaves = [[0, -9, 0], [-3, -6, -0.7], [3, -5, 0.7], [-3.5, -1, -0.8], [3.5, 0, 0.8], [-3, 4, -0.9], [3, 5, 0.9]];
  for (const [lx, ly, a] of leaves) {
    ctx.save(); ctx.translate(x + lx * s, y + ly * s); ctx.rotate(a);
    const g = ctx.createLinearGradient(-3 * s, 0, 3 * s, 0); g.addColorStop(0, '#2e7a38'); g.addColorStop(1, '#5aa848');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 3.2 * s, 1.9 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.25 * s; ctx.beginPath(); ctx.moveTo(-2.8 * s, 0); ctx.lineTo(2.8 * s, 0); ctx.stroke();
    ctx.restore();
  }
}
function glassTumbler(ctx, liquid, fill = 0.6, ice = false, h = 20, w = 8) {
  const base = 14, top = base - h;
  shadow(ctx, base, w + 3);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(-w, top); ctx.lineTo(w, top); ctx.lineTo(w - 1, base); ctx.lineTo(-w + 1, base); ctx.closePath(); ctx.clip();
  ctx.fillStyle = 'rgba(220,236,245,.25)'; ctx.fillRect(-w, top, w * 2, h);
  const ly = base - h * fill;
  ctx.fillStyle = hGrad(ctx, -w, w, liquid, 0.3, 0.15); ctx.globalAlpha = 0.85; ctx.fillRect(-w, ly, w * 2, base - ly); ctx.globalAlpha = 1;
  if (ice) for (const [ix, iy, r] of [[-3, ly + 3, 0.3], [3, ly + 5, -0.4]]) { ctx.save(); ctx.translate(ix, iy); ctx.rotate(r); ctx.fillStyle = 'rgba(245,252,255,.55)'; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.roundRect(-2.6, -2.6, 5.2, 5.2, 1); ctx.fill(); ctx.stroke(); ctx.restore(); }
  shine(ctx, -w * 0.8, top, w * 0.5, h);
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(-w, base - 2.5, w * 2, 2.5);
  ctx.restore();
  ctx.strokeStyle = 'rgba(90,110,130,.7)'; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(-w, top); ctx.lineTo(-w + 1, base); ctx.lineTo(w - 1, base); ctx.lineTo(w, top); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, top, w, 1.3, 0, 0, Math.PI * 2); ctx.stroke();
}
function bubbles(ctx, x0, x1, y0, y1, n = 10) {
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(x0 + ((i * 37) % 100) / 100 * (x1 - x0), y0 + ((i * 61) % 100) / 100 * (y1 - y0), 0.35 + (i % 3) * 0.15, 0, Math.PI * 2); ctx.fill(); }
}
function iceCube(ctx, x, y, s, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const g = ctx.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.5, 'rgba(200,232,250,.75)'); g.addColorStop(1, 'rgba(150,200,235,.8)');
  ctx.fillStyle = g; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 0.5;
  ctx.beginPath(); ctx.roundRect(-s, -s, s * 2, s * 2, s * 0.25); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(-s * 0.7, -s * 0.7, s * 0.6, s * 0.25);
  ctx.strokeStyle = 'rgba(140,190,230,.6)'; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.1); ctx.lineTo(s * 0.4, -s * 0.3); ctx.stroke();
  ctx.restore();
}
function bowl(ctx, col = '#e8e4dc') {
  shadow(ctx, 14, 12);
  ctx.fillStyle = hGrad(ctx, -12, 12, col, 0.3, 0.2);
  ctx.beginPath(); ctx.moveTo(-12, 2); ctx.quadraticCurveTo(-11, 13, 0, 13); ctx.quadraticCurveTo(11, 13, 12, 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.5; ctx.stroke();
}

// ---------- Paniers et caddies (capture) ----------
function wickerBasket(ctx) {
  shadow(ctx, 14, 13);
  // Anse
  ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(0, -1, 9.5, 12, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
  ctx.strokeStyle = '#c08a48'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, -1, 9.5, 12, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  // Corps tressé
  ctx.save();
  ctx.beginPath(); ctx.moveTo(-13, -1); ctx.lineTo(13, -1); ctx.lineTo(10, 13); ctx.quadraticCurveTo(0, 14.5, -10, 13); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#8a5a26'; ctx.fillRect(-14, -2, 28, 17);
  for (let row = 0; row < 6; row++) for (let i = -7; i < 8; i++) {
    const x = i * 3.6 + (row % 2) * 1.8, y = row * 2.5 - 0.5;
    ctx.fillStyle = (i + row) % 2 ? '#d29c58' : '#b8803e';
    ctx.beginPath(); ctx.ellipse(x, y + 1.2, 1.7, 1.15, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-14, 8, 28, 7);
  ctx.restore();
  // Rebord roulé
  ctx.fillStyle = hGrad(ctx, -13.5, 13.5, '#a8743a'); ctx.beginPath(); ctx.roundRect(-13.5, -3, 27, 3.4, 1.7); ctx.fill();
  ctx.strokeStyle = 'rgba(80,45,15,.6)'; ctx.lineWidth = 0.4;
  for (let i = -12; i < 13; i += 2) { ctx.beginPath(); ctx.moveTo(i, -3); ctx.lineTo(i + 1.5, 0.4); ctx.stroke(); }
}
function plasticBasket(ctx, col) {
  shadow(ctx, 14, 13);
  ctx.strokeStyle = shade(col, -0.2); ctx.lineWidth = 1.8;
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * 9, -1); ctx.quadraticCurveTo(k * 6, -12, k * 1, -10); ctx.stroke(); }
  ctx.fillStyle = '#2a2a2e'; ctx.beginPath(); ctx.roundRect(-3, -11.5, 6, 2.6, 1.2); ctx.fill(); // poignée
  ctx.fillStyle = hGrad(ctx, -13, 13, col, 0.35, 0.2);
  ctx.beginPath(); ctx.moveTo(-13, -1); ctx.lineTo(13, -1); ctx.lineTo(11, 13); ctx.lineTo(-11, 13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  for (let r = 0; r < 3; r++) for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.roundRect(i * 2.4 - 0.8, 2 + r * 3.5, 1.6, 2.2, 0.5); ctx.fill(); }
  ctx.fillStyle = shade(col, 0.2); ctx.fillRect(-13.5, -2.5, 27, 2.2);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(-3, 10, 6, 2); // étiquette
}
function cart(ctx, metal, accent, gold = false) {
  shadow(ctx, 14.5, 14);
  ctx.strokeStyle = metal; ctx.lineWidth = 0.7;
  // Panier grillagé en perspective
  const pts = [[-13, -8], [9, -8], [7, 5], [-10, 5]];
  ctx.fillStyle = gold ? 'rgba(240,200,80,.18)' : 'rgba(200,210,220,.12)';
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (let i = 1; i < 7; i++) { const t = i / 7; ctx.beginPath(); ctx.moveTo(-13 + 22 * t, -8); ctx.lineTo(-10 + 17 * t, 5); ctx.stroke(); }
  for (let j = 1; j < 4; j++) { const t = j / 4; ctx.beginPath(); ctx.moveTo(-13 + 3 * t, -8 + 13 * t); ctx.lineTo(9 - 2 * t, -8 + 13 * t); ctx.stroke(); }
  // Poignée et châssis
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(9, -8); ctx.lineTo(13, -12); ctx.stroke();
  ctx.strokeStyle = accent; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(11, -13); ctx.lineTo(15, -11); ctx.stroke();
  ctx.strokeStyle = metal; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-10, 5); ctx.lineTo(-9, 11); ctx.lineTo(8, 11); ctx.lineTo(7, 5); ctx.stroke();
  // Roues
  ctx.fillStyle = '#222'; for (const x of [-8, 7]) { ctx.beginPath(); ctx.arc(x, 12.5, 1.7, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#888'; ctx.beginPath(); ctx.arc(x, 12.5, 0.6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#222'; }
  // Courses dans le chariot
  ctx.fillStyle = '#2e6a3a'; ctx.fillRect(-7, -14, 3, 7); ctx.fillRect(-6.2, -16, 1.4, 2.5);
  ctx.fillStyle = '#8a1f2a'; ctx.fillRect(-2.5, -13, 3, 6); ctx.fillRect(-1.7, -15, 1.4, 2.5);
  ctx.fillStyle = '#e8c64a'; ctx.fillRect(2, -11, 4, 4);
}

// ---------- Shakers ----------
function cobbler(ctx, metal, accent) {
  shadow(ctx, 14, 9);
  const body = () => { ctx.beginPath(); ctx.moveTo(-7, 14); ctx.lineTo(-5.6, -3); ctx.lineTo(5.6, -3); ctx.lineTo(7, 14); ctx.closePath(); };
  body(); ctx.fillStyle = hGrad(ctx, -7, 7, metal, 0.45, 0.4); ctx.fill();
  ctx.fillStyle = hGrad(ctx, -6, 6, metal, 0.4, 0.35); ctx.beginPath(); ctx.moveTo(-5.8, -3); ctx.lineTo(-4.2, -10); ctx.lineTo(4.2, -10); ctx.lineTo(5.8, -3); ctx.fill(); // couvercle filtre
  ctx.fillStyle = hGrad(ctx, -2.5, 2.5, metal, 0.4, 0.4); ctx.beginPath(); ctx.roundRect(-2.5, -14.5, 5, 4.8, 1.5); ctx.fill(); // bouchon
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 0.4;
  ctx.beginPath(); ctx.moveTo(-5.8, -3); ctx.lineTo(5.8, -3); ctx.moveTo(-4.2, -10); ctx.lineTo(4.2, -10); ctx.stroke();
  if (accent) { ctx.strokeStyle = accent; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-6.4, 6); ctx.lineTo(6.4, 6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-6.6, 8); ctx.lineTo(6.6, 8); ctx.stroke(); }
  // Buée
  ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.arc(-4 + ((i * 37) % 9), 1 + ((i * 53) % 11), 0.35, 0, Math.PI * 2); ctx.fill(); }
}
function boston(ctx) {
  shadow(ctx, 14, 10);
  // Timbale en inox emboîtée sur un verre à mélange
  ctx.save(); ctx.rotate(-0.12);
  ctx.fillStyle = 'rgba(220,236,245,.55)'; ctx.beginPath(); ctx.moveTo(-6, 14); ctx.lineTo(-7.5, 2); ctx.lineTo(7.5, 2); ctx.lineTo(6, 14); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,110,130,.7)'; ctx.lineWidth = 0.5; ctx.stroke();
  ctx.fillStyle = 'rgba(232,180,80,.6)'; ctx.fillRect(-6.5, 8, 13, 5.8);
  ctx.fillStyle = hGrad(ctx, -8.5, 8.5, '#c8ced4', 0.45, 0.45);
  ctx.beginPath(); ctx.moveTo(-8.5, 5); ctx.lineTo(-6.5, -15); ctx.lineTo(6.5, -15); ctx.lineTo(8.5, 5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-4.5, -13, 1.6, 16);
  ctx.restore();
}

// ---------- Soins ----------
function waterBottle(ctx) { // eau gazeuse : petite bouteille en verre, bulles
  smallBottle(ctx, { glass: '#bfe0f0', tint: 0.25, liquid: '#d8eef8', fill: 0.78, w: 6, hgt: 24, neck: 1.8, shoulder: 0.55, labelCol: '#1f5fa8', labelText: 'EAU', labelInk: '#fff', cap: '#c8ccd2', labelY: 0.2, labelH: 0.3 });
  bubbles(ctx, -4, 4, -2, 12, 14);
}

// ---------- Les illustrations ----------
const ART = {
  // Caddies
  panier: wickerBasket,
  super_caddie: (ctx) => plasticBasket(ctx, '#2f6fb8'),
  hyper_caddie: (ctx) => cart(ctx, '#9aa4ae', '#c0281e'),
  chariot_dore: (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 18); g.addColorStop(0, 'rgba(255,220,120,.45)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g; ctx.fillRect(-18, -18, 36, 36);
    cart(ctx, '#d4af37', '#8a1f2a', true);
    ctx.fillStyle = '#fff6c8'; for (const [x, y] of [[-12, -12], [12, -4], [-4, 9]]) { ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x + 0.6, y - 0.6); ctx.lineTo(x + 2, y); ctx.lineTo(x + 0.6, y + 0.6); ctx.lineTo(x, y + 2); ctx.lineTo(x - 0.6, y + 0.6); ctx.lineTo(x - 2, y); ctx.lineTo(x - 0.6, y - 0.6); ctx.fill(); }
  },
  // Shakers
  shaker_base: (ctx) => cobbler(ctx, '#b8c0c8'),
  shaker_inox: boston,
  shaker_barman: (ctx) => cobbler(ctx, '#c8964a', '#5a3a1a'),
  // Soins
  glacon: (ctx) => { shadow(ctx, 14, 11); iceCube(ctx, -4, 7, 6, -0.15); iceCube(ctx, 5, 9, 4.5, 0.3); iceCube(ctx, 2, -3, 5, 0.1); },
  citron_vert_soin: (ctx) => { shadow(ctx, 14, 12); wholeFruit(ctx, 5, 4, 8, 7.5, '#4a9a3a'); citrusHalf(ctx, -5, 6, 8, '#3a8a2a', '#b8e07a'); },
  eau_gazeuse_soin: waterBottle,
  grand_verre_eau: (ctx) => { glassTumbler(ctx, '#cfe8f6', 0.75, true, 26, 8); bubbles(ctx, -5, 5, 0, 12, 6); },

  // Ingrédients
  amer: (ctx) => smallBottle(ctx, { liquid: '#c8661e', glass: '#3a2a1a', tint: 0.35, labelCol: '#f2e2b8', labelText: 'AMER', labelInk: '#8a1f1a', cap: '#8a1f1a', shoulder: 0.66 }),
  angostura: (ctx) => { // petite fiole aux bitters, étiquette en papier trop grande
    smallBottle(ctx, { liquid: '#5a1a0e', glass: '#3a2414', tint: 0.4, w: 5, hgt: 21, neck: 1.6, cap: '#e8c020', capH: 3.5 });
    ctx.fillStyle = '#f6f0e0'; ctx.beginPath(); ctx.roundRect(-6.2, -3, 12.4, 16, 0.8); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.4; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 7; i++) ctx.fillRect(-4.6, -1 + i * 1.8, 9.2 - (i % 3) * 1.5, 0.45);
    text(ctx, 'BITTERS', 0, 11, 2.4, '#8a1f1a', SANS, 800, 10);
  },
  aperitif_a_l_orange: (ctx) => { smallBottle(ctx, { liquid: '#f06a14', glass: '#f8eee4', tint: 0.08, w: 6.5, hgt: 24, labelCol: '#f6ead2', labelText: 'APÉRITIF', labelInk: '#c8401a', cap: '#2a2a2a', fill: 0.85 }); },
  blanc_d_oeuf: (ctx) => {
    bowl(ctx, '#dcd6cc');
    ctx.fillStyle = 'rgba(250,250,245,.9)'; ctx.beginPath(); ctx.ellipse(0, 2.5, 10.5, 2.2, 0, 0, Math.PI * 2); ctx.fill(); // blanc mousseux
    for (let i = 0; i < 9; i++) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-8 + i * 2, 1.6 + (i % 2), 1.4, 0, Math.PI * 2); ctx.fill(); }
    const g = ctx.createRadialGradient(-6, -10, 0.5, -4, -7, 8); g.addColorStop(0, '#fff8ec'); g.addColorStop(1, '#e2cfae');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(-3, -7, 5.5, 7, -0.4, 0, Math.PI * 2); ctx.fill(); // œuf entier
    ctx.fillStyle = '#e6d6b8'; ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(13, -6); ctx.quadraticCurveTo(12, 0, 9.5, 0); ctx.quadraticCurveTo(7, 0, 6, -6); ctx.fill(); // coquille cassée
    ctx.strokeStyle = '#c8b898'; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(6, -6); ctx.lineTo(7, -7.2); ctx.lineTo(8, -6); ctx.lineTo(9.5, -7.4); ctx.lineTo(11, -6); ctx.lineTo(12.5, -7); ctx.lineTo(13, -6); ctx.stroke();
  },
  calvados: (ctx) => { smallBottle(ctx, { liquid: '#c87a2a', glass: '#f2ece2', tint: 0.1, w: 7, hgt: 22, neck: 2, shoulder: 0.5, labelCol: '#f2ead6', labelText: 'CALVADOS', labelInk: '#6a2a1a', cap: '#3a2a1a' }); wholeFruit(ctx, 8.5, 10, 4, 3.8, '#c0281e', '#3e7a32'); },
  citron: (ctx) => { shadow(ctx, 14, 12); wholeFruit(ctx, 5, 4, 8.5, 7, '#f2d43a', '#4e8a32'); citrusHalf(ctx, -5, 7, 7.5, '#e8c42a', '#f8ec7a'); },
  citron_vert: (ctx) => { shadow(ctx, 14, 12); wholeFruit(ctx, -4, 3, 7.5, 7, '#4a9a3a'); citrusHalf(ctx, 5, 7, 7, '#3a8a2a', '#c4e486'); },
  cola: (ctx) => can(ctx, '#7a1418', '#2a0a0a', 'COLA'),
  creme: (ctx) => { // petit pot à crème en céramique
    shadow(ctx, 14, 10);
    ctx.fillStyle = hGrad(ctx, -8, 8, '#f2ece0', 0.25, 0.2);
    ctx.beginPath(); ctx.moveTo(-7, -6); ctx.quadraticCurveTo(-9, 6, -6, 14); ctx.lineTo(6, 14); ctx.quadraticCurveTo(9, 6, 7, -6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d8d0c0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(9, 3, 3.8, -1.2, 1.4); ctx.stroke();
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(0, -6, 7, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2ece0'; ctx.beginPath(); ctx.moveTo(-7, -6); ctx.lineTo(-10, -8); ctx.lineTo(-6, -7.5); ctx.fill(); // bec
    ctx.fillStyle = '#2a4a8a'; ctx.fillRect(-7.6, 4, 15.2, 1);
  },
  creme_de_cassis: (ctx) => {
    smallBottle(ctx, { liquid: '#3a0a2a', glass: '#f0e8ec', tint: 0.08, w: 6.5, hgt: 24, labelCol: '#f2e8d0', labelText: 'CASSIS', labelInk: '#5a1040', cap: '#5a1040' });
    ctx.fillStyle = '#2a0820'; for (const [x, y] of [[8, 10], [10, 12], [7.5, 12.5], [9.5, 9]]) { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(7.6, 9.6, 0.4, 0, Math.PI * 2); ctx.fill();
  },
  eau: (ctx) => { // carafe
    shadow(ctx, 14, 10);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-3, -14); ctx.lineTo(3, -14); ctx.lineTo(3, -7); ctx.quadraticCurveTo(10, -2, 9, 14); ctx.lineTo(-9, 14); ctx.quadraticCurveTo(-10, -2, -3, -7); ctx.closePath();
    ctx.fillStyle = 'rgba(220,236,245,.3)'; ctx.fill(); ctx.strokeStyle = 'rgba(90,110,130,.7)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.clip();
    ctx.fillStyle = 'rgba(180,215,240,.6)'; ctx.fillRect(-10, -1, 20, 15);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-10, -1, 20, 0.6);
    shine(ctx, -7, -14, 3.5, 28, 0.5);
    ctx.restore();
  },
  eau_gazeuse: waterBottle,
  espresso: (ctx) => { // tasse et sa soucoupe
    shadow(ctx, 14, 13);
    ctx.fillStyle = hGrad(ctx, -13, 13, '#f2eee6', 0.2, 0.1); ctx.beginPath(); ctx.ellipse(0, 11, 13, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hGrad(ctx, -8, 8, '#f6f2ea', 0.25, 0.15);
    ctx.beginPath(); ctx.moveTo(-8, -2); ctx.quadraticCurveTo(-8, 10, 0, 10); ctx.quadraticCurveTo(8, 10, 8, -2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e6e0d4'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(9.2, 2.5, 2.8, -1.3, 1.5); ctx.stroke();
    ctx.fillStyle = '#3a1a08'; ctx.beginPath(); ctx.ellipse(0, -2, 8, 2.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8945a'; ctx.beginPath(); ctx.ellipse(0, -2, 6.6, 1.6, 0, 0, Math.PI * 2); ctx.fill(); // crema
    ctx.fillStyle = 'rgba(255,240,210,.5)'; ctx.beginPath(); ctx.ellipse(-2, -2.3, 2, 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-3, -6); ctx.quadraticCurveTo(-1, -9, -3, -12); ctx.moveTo(2, -6); ctx.quadraticCurveTo(4, -10, 2, -13); ctx.stroke(); // vapeur
  },
  fruits: (ctx) => { // coupe de fruits rouges et d'agrumes
    bowl(ctx, '#d8ccb4');
    wholeFruit(ctx, -5, -1, 5, 4.8, '#e07a10', '#3e7a32');
    wholeFruit(ctx, 4.5, -2, 4.6, 4.4, '#c0281e');
    ctx.fillStyle = '#5a1a6a'; for (const [x, y] of [[-1, 2], [1.5, 1.5], [0.2, 0], [9, 1], [-9, 1.5]]) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#d02040'; for (const [x, y] of [[-3, 3], [6, 2.5]]) { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill(); }
  },
  ginger_ale: (ctx) => can(ctx, '#d8b04a', '#2e6a3a', 'GINGER'),
  ginger_beer: (ctx) => { // bouteille en grès
    shadow(ctx, 14, 9);
    ctx.fillStyle = hGrad(ctx, -7, 7, '#d8c4a0', 0.35, 0.15);
    ctx.beginPath(); ctx.moveTo(-6.5, 14); ctx.lineTo(-6.5, -3); ctx.quadraticCurveTo(-6.5, -8, -2.5, -9); ctx.lineTo(-2.5, -13); ctx.lineTo(2.5, -13); ctx.lineTo(2.5, -9); ctx.quadraticCurveTo(6.5, -8, 6.5, -3); ctx.lineTo(6.5, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = hGrad(ctx, -7, 7, '#7a5232', 0.3, 0.1); ctx.beginPath(); ctx.moveTo(-6.5, -3); ctx.quadraticCurveTo(-6.5, -8, -2.5, -9); ctx.lineTo(-2.5, -13); ctx.lineTo(2.5, -13); ctx.lineTo(2.5, -9); ctx.quadraticCurveTo(6.5, -8, 6.5, -3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2e8d0'; ctx.fillRect(-6.5, 1, 13, 8);
    text(ctx, 'GINGER', 0, 3.6, 2.8, '#6a3a1a', SANS, 800, 12);
    text(ctx, 'BEER', 0, 6.6, 2.8, '#6a3a1a', SANS, 800, 12);
  },
  glace_pilee: (ctx) => {
    bowl(ctx, '#c8d8e4');
    for (let i = 0; i < 26; i++) {
      const x = -10 + ((i * 37) % 21), y = 1 - ((i * 53) % 9);
      ctx.fillStyle = i % 3 ? 'rgba(240,250,255,.95)' : 'rgba(190,225,245,.9)';
      ctx.beginPath(); ctx.moveTo(x, y - 1.6); ctx.lineTo(x + 1.8, y); ctx.lineTo(x + 0.4, y + 1.6); ctx.lineTo(x - 1.5, y + 0.6); ctx.closePath(); ctx.fill();
    }
  },
  grenadine: (ctx) => smallBottle(ctx, { liquid: '#c0102a', glass: '#f4eef0', tint: 0.08, w: 7, hgt: 25, neck: 2.2, shoulder: 0.66, labelCol: '#fbf2e4', labelText: 'GRENADINE', labelInk: '#a00c22', cap: '#a00c22', fill: 0.86 }),
  jus_d_ananas: (ctx) => { carton(ctx, '#e8b830', (c, x, y, r) => { wholeFruit(c, x, y + 0.5, r * 0.7, r * 0.95, '#d8a020'); c.fillStyle = '#3e7a32'; for (let i = -1; i <= 1; i++) { c.beginPath(); c.ellipse(x + i * 0.9, y - r * 1.2, 0.5, 1.6, i * 0.4, 0, Math.PI * 2); c.fill(); } }, 'ANANAS'); },
  jus_d_orange: (ctx) => { carton(ctx, '#f08a1a', (c, x, y, r) => citrusHalf(c, x, y, r, '#e07a10', '#fbb04a'), 'ORANGE'); },
  jus_de_cranberry: (ctx) => { carton(ctx, '#a8102a', (c, x, y, r) => { c.fillStyle = '#c0102a'; for (const [dx, dy] of [[0, 0], [-1.8, 1], [1.8, 1], [0, -1.6]]) { c.beginPath(); c.arc(x + dx, y + dy, 1.4, 0, Math.PI * 2); c.fill(); } }, 'CRANBERRY'); },
  jus_de_fruits: (ctx) => { carton(ctx, '#e05a6a', (c, x, y, r) => { wholeFruit(c, x - 1.2, y, r * 0.5, r * 0.5, '#e07a10'); wholeFruit(c, x + 1.4, y + 0.6, r * 0.45, r * 0.45, '#c0281e'); }, 'MULTIFRUIT'); },
  jus_de_pamplemousse: (ctx) => { shadow(ctx, 14, 12); wholeFruit(ctx, 5, 3, 9, 8.5, '#f0a050'); citrusHalf(ctx, -5, 7, 8.5, '#e8803a', '#f49a8a', 11); },
  lait_de_coco: (ctx) => {
    shadow(ctx, 14, 13);
    // Noix de coco entière et moitié ouverte avec la chair blanche
    ctx.fillStyle = '#5a3a1e'; ctx.beginPath(); ctx.ellipse(5, 2, 8, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,15,5,.6)'; ctx.lineWidth = 0.4; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(-2 + i * 1.2, -4 + (i % 3)); ctx.lineTo(0 + i * 1.2, 8 - (i % 2)); ctx.stroke(); }
    ctx.fillStyle = '#4a2e16'; ctx.beginPath(); ctx.moveTo(-14, 5); ctx.quadraticCurveTo(-5, 18, 4, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8f4ea'; ctx.beginPath(); ctx.ellipse(-5, 5, 8.6, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.ellipse(-5, 5, 6.6, 1.8, 0, 0, Math.PI * 2); ctx.fill();
  },
  limonade: (ctx) => { // bouteille à bouchon mécanique
    smallBottle(ctx, { liquid: '#f0f4e0', glass: '#dfeee6', tint: 0.2, w: 6.5, hgt: 25, neck: 2.2, shoulder: 0.6, labelCol: '#f6f2e2', labelText: 'LIMONADE', labelInk: '#2a5a8a', cap: '#e8e4dc', capH: 2.8, fill: 0.85 });
    ctx.strokeStyle = '#9aa0a8'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-2.6, -9); ctx.lineTo(-3.2, -14); ctx.moveTo(2.6, -9); ctx.lineTo(3.2, -14); ctx.stroke();
    ctx.fillStyle = '#c0281e'; ctx.fillRect(-2.6, -10.6, 5.2, 0.8);
    bubbles(ctx, -4, 4, -2, 12, 10);
  },
  menthe: (ctx) => { shadow(ctx, 14, 10); mintSprig(ctx, 0, 0, 1.25); },
  sirop_d_orgeat: (ctx) => smallBottle(ctx, { liquid: '#f2ead6', glass: '#f4f0e8', tint: 0.08, w: 7, hgt: 25, neck: 2.2, shoulder: 0.66, labelCol: '#e8d6a8', labelText: 'ORGEAT', labelInk: '#6a4a1e', cap: '#d4af37', fill: 0.86 }),
  sirop_de_menthe: (ctx) => smallBottle(ctx, { liquid: '#2aa84a', glass: '#f0f4ee', tint: 0.08, w: 7, hgt: 25, neck: 2.2, shoulder: 0.66, labelCol: '#f6f2e2', labelText: 'MENTHE', labelInk: '#1e7a3a', cap: '#1e7a3a', fill: 0.86 }),
  sirop_miel_gingembre: (ctx) => {
    shadow(ctx, 14, 12);
    // Pot de miel en verre
    ctx.save();
    ctx.beginPath(); ctx.roundRect(-11, -4, 13, 18, 2.5); ctx.clip();
    const g = ctx.createLinearGradient(-11, 0, 2, 0); g.addColorStop(0, '#a8661a'); g.addColorStop(0.4, '#f0b030'); g.addColorStop(1, '#a8661a');
    ctx.fillStyle = g; ctx.fillRect(-11, -1, 13, 15);
    shine(ctx, -10, -4, 3, 18, 0.55);
    ctx.restore();
    ctx.fillStyle = hGrad(ctx, -11.5, 2.5, '#d4af37'); ctx.beginPath(); ctx.roundRect(-11.5, -7, 14, 3.5, 1); ctx.fill();
    ctx.fillStyle = '#f2e8d0'; ctx.fillRect(-10, 3, 11, 5);
    text(ctx, 'MIEL', -4.5, 5.6, 2.8, '#8a4a10', SANS, 800, 10);
    // Racine de gingembre
    ctx.fillStyle = '#d8b880';
    for (const [x, y, rx, ry, a] of [[7, 8, 5, 2.8, 0.2], [9.5, 4.5, 2.4, 3.4, -0.4], [4.5, 5, 2, 3, 0.5]]) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(120,80,40,.5)'; ctx.lineWidth = 0.3; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(4 + i * 2, 6.5); ctx.lineTo(4.5 + i * 2, 10); ctx.stroke(); }
  },
  soda: (ctx) => can(ctx, '#2f8ac8', '#f2f2ee', 'SODA'),
  sucre: (ctx) => {
    shadow(ctx, 14, 12);
    const cube = (x, y, s) => {
      ctx.fillStyle = '#fbfaf6'; ctx.beginPath(); ctx.moveTo(x, y - s * 0.5); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s * 0.5); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e6e2d8'; ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x, y + s * 0.5); ctx.lineTo(x, y + s * 1.5); ctx.lineTo(x - s, y + s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d4cfc4'; ctx.beginPath(); ctx.moveTo(x + s, y); ctx.lineTo(x, y + s * 0.5); ctx.lineTo(x, y + s * 1.5); ctx.lineTo(x + s, y + s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 6; i++) { ctx.fillRect(x - s * 0.8 + ((i * 37) % 10) / 10 * s * 1.6, y - s * 0.2 + ((i * 53) % 10) / 10 * s, 0.4, 0.4); }
    };
    cube(-5, 2, 5.5); cube(5, 4, 5.5); cube(0, -5, 5.5);
  },
  sucre_de_canne: (ctx) => {
    shadow(ctx, 14, 13);
    // Tas de sucre roux et tronçons de canne
    ctx.fillStyle = '#b8783a'; ctx.beginPath(); ctx.moveTo(-12, 13); ctx.quadraticCurveTo(-4, -2, 4, 13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,160,.5)'; for (let i = 0; i < 18; i++) { ctx.fillRect(-10 + ((i * 37) % 13), 4 + ((i * 53) % 9), 0.6, 0.6); }
    for (const [x, rot] of [[6, -0.3], [10, 0.15]]) {
      ctx.save(); ctx.translate(x, 2); ctx.rotate(rot);
      ctx.fillStyle = hGrad(ctx, -1.8, 1.8, '#c8b060', 0.3, 0.2); ctx.fillRect(-1.8, -12, 3.6, 24);
      ctx.fillStyle = '#8a7a3a'; for (let y = -10; y < 12; y += 6) ctx.fillRect(-2, y, 4, 1);
      ctx.restore();
    }
  },
  tonic: (ctx) => { smallBottle(ctx, { liquid: '#eef6f4', glass: '#dfe9e6', tint: 0.18, w: 5.5, hgt: 25, neck: 1.8, shoulder: 0.55, labelCol: '#1e2a4a', labelText: 'TONIC', labelInk: '#e8c84a', cap: '#e8c84a', fill: 0.85 }); bubbles(ctx, -3.5, 3.5, -3, 12, 10); },
  triple_sec: (ctx) => smallBottle(ctx, { liquid: '#f6efe0', glass: '#e8a050', tint: 0.4, w: 7, hgt: 22, neck: 2, square: true, shoulder: 0.7, labelCol: '#f2e2c0', labelText: 'TRIPLE SEC', labelInk: '#c0401a', cap: '#c0401a', fill: 0.86 }),
  vermouth_rouge: (ctx) => smallBottle(ctx, { liquid: '#6a1218', glass: '#3a2a1e', tint: 0.3, w: 7, hgt: 25, neck: 2.2, shoulder: 0.58, labelCol: '#f2e6cc', labelText: 'VERMOUTH', labelInk: '#8a1a1e', cap: '#8a1a1e', fill: 0.85 }),
  zeste_d_orange: (ctx) => {
    shadow(ctx, 14, 12);
    // Zeste en spirale (hélice) : moitiés arrière plus sombres, moitiés avant éclairées
    const coil = (y, rx, back) => {
      ctx.strokeStyle = back ? '#b8561a' : '#f08a20'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, y, rx, 2.4, 0.25, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI); ctx.stroke();
      if (!back) { ctx.strokeStyle = 'rgba(255,220,150,.8)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(0, y - 0.6, rx * 0.9, 1.8, 0.25, 0.3, Math.PI - 0.3); ctx.stroke(); }
    };
    const rows = [[-9, 7], [-4, 8], [1, 8.5], [6, 7.5]];
    ctx.lineCap = 'round';
    for (const [y, rx] of rows) coil(y, rx, true);
    for (const [y, rx] of rows) coil(y, rx, false);
    ctx.strokeStyle = '#f08a20'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(6.5, 6.5); ctx.quadraticCurveTo(9, 11, 5, 13); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = 'rgba(255,255,255,.45)'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(-6 + (k * 37) % 12, -8 + (k * 53) % 16, 0.3, 0, Math.PI * 2); ctx.fill(); }
  },


  // Objets clés
  teilledex: (ctx) => { // appareil de poche façon carnet électronique en cuir bordeaux
    shadow(ctx, 15, 11);
    ctx.fillStyle = hGrad(ctx, -10, 10, '#6a1a26', 0.4, 0.15); ctx.beginPath(); ctx.roundRect(-10, -14, 20, 28, 2.5); ctx.fill();
    ctx.strokeStyle = 'rgba(212,175,55,.7)'; ctx.lineWidth = 0.5; ctx.setLineDash([0.8, 0.6]); ctx.beginPath(); ctx.roundRect(-9, -13, 18, 26, 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#1a2a2e'; ctx.beginPath(); ctx.roundRect(-7, -10, 14, 12, 1); ctx.fill();
    const sg = ctx.createLinearGradient(0, -10, 0, 2); sg.addColorStop(0, '#5ad0c8'); sg.addColorStop(1, '#2a8a8a');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.roundRect(-6, -9, 12, 10, 0.6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(-1, -8, 2, 2); ctx.fillRect(-1.8, -6, 3.6, 6); // bouteille à l'écran
    ctx.fillStyle = '#d4af37'; ctx.beginPath(); ctx.arc(0, 7.5, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a1a'; ctx.beginPath(); ctx.arc(0, 7.5, 1.4, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'TEILLEDEX', 0, 11.6, 2.2, '#d4af37', SANS, 800, 16);
  },
  cartKey: (ctx) => { // clé de voiturette avec porte-clés balle de golf
    shadow(ctx, 14, 11);
    ctx.save(); ctx.rotate(-0.5);
    ctx.fillStyle = hGrad(ctx, -2, 2, '#c8ccd2', 0.4, 0.4);
    ctx.beginPath(); ctx.arc(-6, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1e22'; ctx.beginPath(); ctx.arc(-6, 0, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hGrad(ctx, -1.5, 1.5, '#c8ccd2', 0.4, 0.4); ctx.fillRect(-2, -1.4, 14, 2.8);
    ctx.fillRect(7, 1.2, 1.8, 2.4); ctx.fillRect(10, 1.2, 1.8, 3.2);
    ctx.restore();
    ctx.strokeStyle = '#9aa0a8'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(-6, 6, 3, 0, Math.PI * 2); ctx.stroke();
    const g = ctx.createRadialGradient(-8, 9, 0.5, -7, 10, 5); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c8ccd2');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(-7, 11, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-9 + (i % 3) * 2, 9.5 + Math.floor(i / 3) * 1.8, 0.4, 0, Math.PI * 2); ctx.fill(); }
  },
  carnet: (ctx) => { // carnet en cuir avec élastique et signet
    shadow(ctx, 15, 11);
    ctx.fillStyle = '#efe6d0'; ctx.fillRect(-8, -12.5, 18, 26); // tranche des pages
    ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 0.25; for (let y = -12; y < 13; y += 1) { ctx.beginPath(); ctx.moveTo(9, y); ctx.lineTo(10, y); ctx.stroke(); }
    ctx.fillStyle = hGrad(ctx, -10, 8, '#6a4224', 0.35, 0.15); ctx.beginPath(); ctx.roundRect(-10, -14, 19, 28, [1, 2.5, 2.5, 1]); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(4.5, -14, 1.4, 28); // élastique
    ctx.fillStyle = '#8a1f2a'; ctx.beginPath(); ctx.moveTo(-3, 14); ctx.lineTo(-3, 18); ctx.lineTo(-2, 17); ctx.lineTo(-1, 18); ctx.lineTo(-1, 14); ctx.fill(); // signet
    ctx.strokeStyle = 'rgba(255,230,180,.25)'; ctx.lineWidth = 0.4; ctx.strokeRect(-8.5, -12.5, 11.5, 25);
    text(ctx, 'Curiosités', -2.8, -6, 2.6, '#e8d0a0', SERIF, 600, 10);
  },
};

// ---------- Badges ----------
function medal(ctx, ribbon, drawEmblem) {
  // Ruban à deux pans puis médaille dorée
  ctx.fillStyle = ribbon[0]; ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(-1, -16); ctx.lineTo(3, -2); ctx.lineTo(-2, -2); ctx.fill();
  ctx.fillStyle = ribbon[1]; ctx.beginPath(); ctx.moveTo(6, -16); ctx.lineTo(1, -16); ctx.lineTo(-3, -2); ctx.lineTo(2, -2); ctx.fill();
  shadow(ctx, 16, 9);
  const g = ctx.createRadialGradient(-3, 2, 1, 0, 5, 11);
  g.addColorStop(0, '#fff2b0'); g.addColorStop(0.5, '#e0b440'); g.addColorStop(1, '#9a7020');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 5, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6418'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(0, 5, 7.8, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 8.6, 5 + Math.sin(a) * 8.6); ctx.lineTo(Math.cos(a) * 9.4, 5 + Math.sin(a) * 9.4); ctx.stroke(); }
  ctx.save(); ctx.translate(0, 5); drawEmblem(ctx); ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-3.5, 1, 2.5, 1.2, -0.6, 0, Math.PI * 2); ctx.fill();
}
const BADGES = {
  'Ticket de Caisse': (ctx) => medal(ctx, ['#c0281e', '#8a1a14'], (c) => { // ticket de caisse froissé
    c.fillStyle = '#fbf8f0'; c.beginPath(); c.moveTo(-3, -5); c.lineTo(3, -5); c.lineTo(3, 4); for (let i = 0; i < 6; i++) c.lineTo(3 - i * 1.2 - 0.6, 4 + (i % 2 ? 0 : 1)); c.lineTo(-3, 4); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 5; i++) c.fillRect(-2.2, -3.8 + i * 1.5, 4.4 - (i % 2) * 1.5, 0.4);
  }),
  'Tire-Bouchon': (ctx) => medal(ctx, ['#6e1a26', '#4a0e18'], (c) => { // tire-bouchon
    c.fillStyle = '#5a3a22'; c.beginPath(); c.roundRect(-5, -5.5, 10, 2.4, 1.2); c.fill();
    c.strokeStyle = '#d8dce0'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, -3);
    for (let i = 0; i <= 16; i++) c.lineTo(Math.sin(i * 1.2) * 1.4, -3 + i * 0.5); c.stroke();
  }),
  'Sous-Bock': (ctx) => medal(ctx, ['#1e4a8a', '#12305a'], (c) => { // sous-bock en carton
    c.fillStyle = '#efe2c4'; c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#1e4a8a'; c.lineWidth = 0.5; c.beginPath(); c.arc(0, 0, 4, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#c0281e'; c.beginPath(); c.arc(0, 0, 2, 0, Math.PI * 2); c.fill();
  }),
  Alambic: (ctx) => medal(ctx, ['#b8702a', '#8a4a1a'], (c) => { // alambic en cuivre
    c.fillStyle = '#c8783a'; c.beginPath(); c.arc(-1, 1.5, 3.4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(-2, -2); c.quadraticCurveTo(-1, -5, 1, -5); c.lineTo(4.5, -2); c.lineTo(4, -1.4); c.lineTo(1, -4); c.lineTo(0, -1.8); c.fill();
  }),
  "Béret d'Or": (ctx) => medal(ctx, ['#1a1a1a', '#3a3a3a'], (c) => { // béret
    c.fillStyle = '#1e1e22'; c.beginPath(); c.ellipse(0, 0.5, 5.5, 3, -0.15, 0, Math.PI * 2); c.fill();
    c.fillRect(-0.3, -3.6, 0.8, 1.6);
  }),
};

/**
 * Dessine l'illustration d'un objet centrée en (cx, cy), dans un carré de `size` px.
 * item : entrée de items.json, ou objet clé { id, badge?, name }.
 */
export function drawItemArt(ctx, item, cx, cy, size) {
  if (!item) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 32, size / 32);
  ctx.lineJoin = 'round';
  const badgeName = item.badge ? item.name.replace(/^Badge /, '') : null;
  const fn = badgeName ? BADGES[badgeName] ?? BADGES['Sous-Bock'] : ART[item.id];
  if (fn) fn(ctx);
  else smallBottle(ctx, { liquid: '#c8a070', labelCol: '#f2ead6', labelText: (item.name ?? '?').slice(0, 8).toUpperCase(), cap: '#555' });
  ctx.restore();
}

/** Liste des objets illustrés (pour vérification). */
export const ILLUSTRATED = Object.keys(ART);
