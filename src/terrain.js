// Rendu « organique » des extérieurs : herbe texturée, chemins et eau aux bords arrondis,
// hautes herbes en touffes, arbres en masses de feuillage, maisons dessinées comme des bâtiments entiers.
// Le but : casser l'effet « grille de cubes » en dessinant des formes qui débordent des tuiles.

const T = 16;

// Palette plus naturelle et moins saturée
const C = {
  grass: '#6f9a52', grassDark: '#5a8442', grassLight: '#88b066',
  dirt: '#c9ae80', dirtEdge: '#a68858', dirtDark: '#b29466',
  water: '#2f6f8f', waterDeep: '#235670', waterLight: '#5d9fbe', shore: '#cdbb8a',
  tall: '#4b7a3a', tallLight: '#6e9c4c', tallDark: '#38602c',
  leafDark: '#2f5a2c', leaf: '#3f7234', leafLight: '#5f9446', leafHi: '#86b45c', trunk: '#5a3e2a',
};

/** Petit hachage déterministe : même tuile = même variation à chaque image. */
function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// ---------- Texture d'herbe (motif répété) ----------
let grassPattern = null;
const PAT = 128, PAT_SCALE = 4;
function makeGrassPattern(ctx) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = PAT * PAT_SCALE;
  const g = cv.getContext('2d');
  g.scale(PAT_SCALE, PAT_SCALE);
  g.fillStyle = C.grass;
  g.fillRect(0, 0, PAT, PAT);
  // Taches douces de variation
  for (let i = 0; i < 26; i++) {
    const x = hash(i, 1) * PAT, y = hash(i, 2) * PAT, r = 8 + hash(i, 3) * 18;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    const col = hash(i, 4) > 0.5 ? '134,176,102' : '84,124,62';
    rg.addColorStop(0, `rgba(${col},.35)`); rg.addColorStop(1, `rgba(${col},0)`);
    for (const ox of [-PAT, 0, PAT]) for (const oy of [-PAT, 0, PAT]) {
      g.save(); g.translate(ox, oy); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
    }
  }
  // Brins d'herbe
  for (let i = 0; i < 900; i++) {
    const x = hash(i, 5) * PAT, y = hash(i, 6) * PAT, len = 1.2 + hash(i, 7) * 2.2;
    const lean = (hash(i, 8) - 0.5) * 1.4;
    g.strokeStyle = hash(i, 9) > 0.55 ? 'rgba(150,190,110,.55)' : 'rgba(70,110,50,.5)';
    g.lineWidth = 0.35;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, y - len); g.stroke();
  }
  // Petites fleurs sauvages très discrètes
  for (let i = 0; i < 18; i++) {
    g.fillStyle = ['rgba(240,232,200,.7)', 'rgba(230,200,90,.6)', 'rgba(200,170,220,.55)'][i % 3];
    g.beginPath(); g.arc(hash(i, 11) * PAT, hash(i, 12) * PAT, 0.45, 0, Math.PI * 2); g.fill();
  }
  grassPattern = ctx.createPattern(cv, 'repeat');
}

function fillGrass(ctx, camX, camY, w, h) {
  if (!grassPattern) makeGrassPattern(ctx);
  grassPattern.setTransform(new DOMMatrix().translate(-camX % PAT, -camY % PAT).scale(1 / PAT_SCALE));
  ctx.fillStyle = grassPattern;
  ctx.fillRect(0, 0, w, h);
}

// ---------- Formes « blob » (chemins, eau, hautes herbes) ----------
/** Trace l'union arrondie de toutes les tuiles d'un type : cercles aux centres + ponts entre voisines. */
function blobPath(ctx, cells, set, camX, camY, r) {
  ctx.beginPath();
  for (const [x, y] of cells) {
    const cx = x * T + 8 - camX, cy = y * T + 8 - camY;
    ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (set.has(`${x + 1},${y}`)) ctx.rect(cx, cy - r, T, r * 2);
    if (set.has(`${x},${y + 1}`)) ctx.rect(cx - r, cy, r * 2, T);
    // Remplit les carrés pleins 2×2 pour éviter les trous au milieu des zones larges
    if (set.has(`${x + 1},${y}`) && set.has(`${x},${y + 1}`) && set.has(`${x + 1},${y + 1}`)) ctx.rect(cx, cy, T, T);
  }
}

function cellsOf(map, x0, y0, x1, y1, chars, pad = 1) {
  const cells = [], set = new Set();
  for (let y = y0 - pad; y <= y1 + pad; y++) {
    for (let x = x0 - pad; x <= x1 + pad; x++) {
      const c = map.rows[y]?.[x];
      if (c !== undefined && chars.includes(c)) { cells.push([x, y]); set.add(`${x},${y}`); }
    }
  }
  return { cells, set };
}

function drawPaths(ctx, map, view, camX, camY) {
  const { cells, set } = cellsOf(map, ...view, '=DIs');
  if (!cells.length) return;
  ctx.save();
  // Bord sombre, puis terre, puis nuance centrale plus claire
  ctx.fillStyle = C.dirtEdge; blobPath(ctx, cells, set, camX, camY, 8.6); ctx.fill();
  ctx.fillStyle = C.dirt; blobPath(ctx, cells, set, camX, camY, 7.6); ctx.fill();
  ctx.fillStyle = 'rgba(230,212,170,.35)'; blobPath(ctx, cells, set, camX, camY, 4.5); ctx.fill();
  // Gravillons et ornières
  for (const [x, y] of cells) {
    const px = x * T - camX, py = y * T - camY;
    for (let i = 0; i < 5; i++) {
      const gx = px + 2 + hash(x, y, i) * 12, gy = py + 2 + hash(x, y, i + 9) * 12;
      ctx.fillStyle = hash(x, y, i + 20) > 0.5 ? 'rgba(140,112,74,.55)' : 'rgba(240,226,190,.6)';
      ctx.beginPath(); ctx.ellipse(gx, gy, 0.7 + hash(x, y, i + 30) * 0.6, 0.5, hash(x, y, i) * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Touffes d'herbe qui mordent sur les bords du chemin
  for (const [x, y] of cells) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (set.has(`${x + dx},${y + dy}`) || !'.,f'.includes(map.rows[y + dy]?.[x + dx] ?? '#')) continue;
      for (let i = 0; i < 3; i++) {
        const k = hash(x, y, i + dx * 7 + dy * 13);
        const ex = x * T + 8 - camX + dx * 7.5 + (dy ? (k - 0.5) * 13 : 0);
        const ey = y * T + 8 - camY + dy * 7.5 + (dx ? (k - 0.5) * 13 : 0);
        tuft(ctx, ex, ey + 1, 2.2 + k * 1.5, C.grassDark, C.grassLight);
      }
    }
  }
  ctx.restore();
}

function tuft(ctx, x, y, hgt, dark, light) {
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.strokeStyle = i % 2 ? dark : light;
    ctx.lineWidth = 0.55;
    ctx.beginPath(); ctx.moveTo(x + i * 0.6, y); ctx.quadraticCurveTo(x + i * 0.9, y - hgt * 0.6, x + i * 1.4, y - hgt); ctx.stroke();
  }
}

function drawWater(ctx, map, view, camX, camY, t) {
  const { cells, set } = cellsOf(map, ...view, '~|');
  if (!cells.length) return;
  ctx.save();
  // Berge sableuse puis eau avec dégradé de profondeur
  ctx.fillStyle = C.shore; blobPath(ctx, cells, set, camX, camY, 9.2); ctx.fill();
  ctx.fillStyle = 'rgba(90,120,70,.55)'; blobPath(ctx, cells, set, camX, camY, 8.4); ctx.fill();
  blobPath(ctx, cells, set, camX, camY, 7.6);
  const ys = cells.map(([, y]) => y), top = Math.min(...ys) * T - camY, bot = (Math.max(...ys) + 1) * T - camY;
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, C.waterLight); g.addColorStop(0.35, C.water); g.addColorStop(1, C.waterDeep);
  ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  // Reflets qui ondulent
  ctx.strokeStyle = 'rgba(220,240,250,.45)';
  ctx.lineWidth = 0.6;
  ctx.lineCap = 'round';
  for (const [x, y] of cells) {
    for (let i = 0; i < 2; i++) {
      const k = hash(x, y, i);
      const wx = x * T - camX + 2 + k * 10 + Math.sin(t / 900 + k * 6) * 2;
      const wy = y * T - camY + 4 + i * 7 + Math.sin(t / 700 + x) * 0.6;
      ctx.globalAlpha = 0.4 + Math.sin(t / 500 + k * 9) * 0.3;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 2.5, wy - 1, wx + 5, wy); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Ombre intérieure le long des berges : dégradé sur chaque bord qui touche la terre
  ctx.save();
  blobPath(ctx, cells, set, camX, camY, 7.6); ctx.clip();
  for (const [x, y] of cells) {
    const px = x * T - camX, py = y * T - camY;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (set.has(`${x + dx},${y + dy}`)) continue;
      const ex = px + 8 + dx * 8, ey = py + 8 + dy * 8;
      const g = ctx.createLinearGradient(ex, ey, ex - dx * 6, ey - dy * 6);
      g.addColorStop(0, 'rgba(10,40,60,.5)'); g.addColorStop(1, 'rgba(10,40,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - 4, py - 4, T + 8, T + 8);
    }
  }
  ctx.restore();
  // Nénuphars
  for (const [x, y] of cells) {
    if (hash(x, y, 77) > 0.3) continue;
    const lx = x * T - camX + 4 + hash(x, y, 78) * 8, ly = y * T - camY + 4 + hash(x, y, 79) * 8;
    ctx.fillStyle = '#4f8a44';
    ctx.beginPath(); ctx.arc(lx, ly, 2, 0.3, Math.PI * 2 - 0.3); ctx.lineTo(lx, ly); ctx.fill();
    if (hash(x, y, 80) > 0.5) { ctx.fillStyle = '#f2d6e2'; ctx.beginPath(); ctx.arc(lx + 0.5, ly - 0.5, 0.8, 0, Math.PI * 2); ctx.fill(); }
  }
}

function drawTallGrass(ctx, map, view, camX, camY, t, chars = ',') {
  const { cells, set } = cellsOf(map, ...view, chars);
  if (!cells.length) return;
  ctx.save();
  // Sol plus sombre et irrégulier sous les touffes
  ctx.fillStyle = 'rgba(56,96,44,.65)'; blobPath(ctx, cells, set, camX, camY, 8.8); ctx.fill();
  ctx.lineCap = 'round';
  // Brins hauts qui ondulent (dessinés de haut en bas pour la profondeur)
  for (const [x, y] of cells.sort((a, b) => a[1] - b[1])) {
    const px = x * T - camX, py = y * T - camY;
    for (let i = 0; i < 9; i++) {
      const k = hash(x, y, i);
      const bx = px + 1 + ((i * 1.8 + k * 3) % 15), by = py + 7 + (i % 3) * 3.6 + k * 1.5;
      const hgt = 6 + hash(x, y, i + 40) * 6;
      const sway = Math.sin(t / 520 + x * 0.8 + y * 0.6 + i) * 1.6;
      const shade = hash(x, y, i + 50);
      ctx.strokeStyle = shade > 0.66 ? C.tallLight : shade > 0.33 ? C.tall : C.tallDark;
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + sway * 0.3, by - hgt * 0.55, bx + sway, by - hgt); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFlowers(ctx, map, view, camX, camY, t) {
  const { cells } = cellsOf(map, ...view, 'f', 0);
  const cols = ['#e8d36a', '#d97a8a', '#f2ede0', '#a88ad0'];
  for (const [x, y] of cells) {
    const px = x * T - camX, py = y * T - camY;
    for (let i = 0; i < 6; i++) {
      const fx = px + 2 + hash(x, y, i) * 12, fy = py + 3 + hash(x, y, i + 9) * 11;
      const sway = Math.sin(t / 700 + i + x) * 0.4;
      ctx.strokeStyle = '#4f7a3a'; ctx.lineWidth = 0.45;
      ctx.beginPath(); ctx.moveTo(fx, fy + 3); ctx.lineTo(fx + sway, fy); ctx.stroke();
      ctx.fillStyle = cols[Math.floor(hash(x, y, i + 3) * 4)];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(fx + sway + Math.cos(a) * 0.8, fy + Math.sin(a) * 0.8, 0.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#c99a2a'; ctx.beginPath(); ctx.arc(fx + sway, fy, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---------- Arbres ----------
function drawTrees(ctx, map, view, camX, camY, t) {
  const { cells, set } = cellsOf(map, ...view, '#', 2);
  if (!cells.length) return;
  cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const canopy = (x, y) => {
    const r = 9 + hash(x, y, 1) * 3;
    return { cx: x * T + 8 - camX + (hash(x, y, 2) - 0.5) * 4, cy: y * T + 5 - camY + (hash(x, y, 3) - 0.5) * 3, r };
  };
  // Ombres portées au sol
  ctx.fillStyle = 'rgba(20,40,20,.28)';
  for (const [x, y] of cells) {
    if (set.has(`${x},${y + 1}`)) continue;
    const { cx, r } = canopy(x, y);
    ctx.beginPath(); ctx.ellipse(cx + 2, y * T + 15 - camY, r * 0.95, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Troncs visibles seulement en lisière basse
  for (const [x, y] of cells) {
    if (set.has(`${x},${y + 1}`)) continue;
    const { cx } = canopy(x, y);
    const g = ctx.createLinearGradient(cx - 2, 0, cx + 2, 0);
    g.addColorStop(0, '#3e2a1c'); g.addColorStop(0.5, C.trunk); g.addColorStop(1, '#3a2618');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(cx - 1.8, y * T + 15 - camY); ctx.lineTo(cx - 1.2, y * T + 8 - camY); ctx.lineTo(cx + 1.2, y * T + 8 - camY); ctx.lineTo(cx + 1.8, y * T + 15 - camY); ctx.fill();
  }
  // Feuillage : silhouette bosselée, ombre, lumière venant du haut-gauche
  for (const [x, y] of cells) {
    const { cx, cy, r } = canopy(x, y);
    const sway = Math.sin(t / 1600 + x * 0.7 + y) * 0.4;
    const bumps = 9;
    ctx.fillStyle = C.leafDark;
    ctx.beginPath();
    for (let i = 0; i < bumps; i++) {
      const a = (i / bumps) * Math.PI * 2;
      const rr = r * (0.48 + hash(x, y, i + 10) * 0.12);
      ctx.moveTo(cx + Math.cos(a) * r * 0.62 + rr + sway, cy + Math.sin(a) * r * 0.58);
      ctx.arc(cx + Math.cos(a) * r * 0.62 + sway, cy + Math.sin(a) * r * 0.58, rr, 0, Math.PI * 2);
    }
    ctx.arc(cx + sway, cy, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    // Volume
    const g = ctx.createRadialGradient(cx - r * 0.35 + sway, cy - r * 0.45, 1, cx + sway, cy, r * 1.05);
    g.addColorStop(0, C.leafLight); g.addColorStop(0.55, C.leaf); g.addColorStop(1, 'rgba(47,90,44,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx + sway, cy, r * 0.92, 0, Math.PI * 2); ctx.fill();
    // Grappes de feuilles éclairées
    ctx.fillStyle = 'rgba(134,180,92,.55)';
    for (let i = 0; i < 4; i++) {
      const a = -2.3 + hash(x, y, i + 30) * 1.6;
      const d = r * (0.3 + hash(x, y, i + 31) * 0.35);
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d + sway, cy + Math.sin(a) * d, 1.6 + hash(x, y, i + 32) * 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---------- Maisons ----------
const buildingCache = new WeakMap();
export function buildings(map) {
  if (buildingCache.has(map)) return buildingCache.get(map);
  const seen = new Set(), list = [];
  map.rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (!'hd'.includes(c) || seen.has(`${x},${y}`)) return;
    // Rectangle englobant de la composante connexe
    const stack = [[x, y]]; let x0 = x, x1 = x, y0 = y, y1 = y; const doors = [];
    while (stack.length) {
      const [cx, cy] = stack.pop();
      const k = `${cx},${cy}`;
      if (seen.has(k) || !'hd'.includes(map.rows[cy]?.[cx] ?? '')) continue;
      seen.add(k);
      if (map.rows[cy][cx] === 'd') doors.push(cx);
      x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
    list.push({ x0, y0, x1, y1, doors, seed: list.length });
  }));
  buildingCache.set(map, list);
  return list;
}

function drawHouses(ctx, map, camX, camY, t) {
  for (const b of buildings(map)) {
    const x = b.x0 * T - camX, y = b.y0 * T - camY;
    const w = (b.x1 - b.x0 + 1) * T, h = (b.y1 - b.y0 + 1) * T;
    if (x > 340 || x + w < -20 || y > 260 || y + h < -40) continue;
    const roofs = [['#5a6475', '#475060', '#6c778a'], ['#9a5238', '#7e3f2a', '#b2664a']];
    const [roof, roofDark, roofLight] = roofs[b.seed % 2];
    const wallTop = y + h * 0.42;
    // Ombre au sol
    ctx.fillStyle = 'rgba(20,30,20,.3)';
    ctx.beginPath(); ctx.ellipse(x + w / 2 + 3, y + h + 1, w / 2 + 4, 4, 0, 0, Math.PI * 2); ctx.fill();
    // Murs crépis
    const wg = ctx.createLinearGradient(0, wallTop, 0, y + h);
    wg.addColorStop(0, '#e9dcc2'); wg.addColorStop(1, '#d4c3a3');
    ctx.fillStyle = wg; ctx.fillRect(x + 1, wallTop, w - 2, y + h - wallTop);
    // Colombages
    ctx.strokeStyle = '#6a4a32'; ctx.lineWidth = 1.2;
    ctx.strokeRect(x + 1.6, wallTop + 0.6, w - 3.2, y + h - wallTop - 1.2);
    for (let i = 1; i < 4; i++) { const bx = x + (w * i) / 4; ctx.beginPath(); ctx.moveTo(bx, wallTop); ctx.lineTo(bx, y + h); ctx.stroke(); }
    // Soubassement en pierre
    ctx.fillStyle = '#9c9284'; ctx.fillRect(x + 1, y + h - 3, w - 2, 3);
    // Fenêtres éclairées avec volets
    const doorX = b.doors.length ? (b.doors[0] - b.x0) * T + x : -999;
    for (let i = 0; i < 4; i++) {
      const wx = x + (w * (i + 0.5)) / 4 - 3;
      if (Math.abs(wx + 3 - (doorX + 8)) < 8) continue;
      const wy = wallTop + 5;
      ctx.fillStyle = '#4a3424'; ctx.fillRect(wx - 2.2, wy - 0.5, 1.8, 7); ctx.fillRect(wx + 6.4, wy - 0.5, 1.8, 7);
      const lg = ctx.createLinearGradient(0, wy, 0, wy + 6);
      lg.addColorStop(0, '#ffe2a0'); lg.addColorStop(1, '#e8b860');
      ctx.fillStyle = lg; ctx.fillRect(wx, wy, 6, 6);
      ctx.fillStyle = '#4a3424'; ctx.fillRect(wx + 2.7, wy, 0.6, 6); ctx.fillRect(wx, wy + 2.7, 6, 0.6);
      ctx.fillStyle = '#6a8a3a'; ctx.fillRect(wx - 0.5, wy + 6, 7, 1.6); // jardinière
      ctx.fillStyle = '#d97a8a'; ctx.beginPath(); ctx.arc(wx + 1.5, wy + 6, 0.8, 0, Math.PI * 2); ctx.arc(wx + 4.5, wy + 6, 0.8, 0, Math.PI * 2); ctx.fill();
    }
    // Porte
    for (const dxTile of b.doors) {
      const dx = dxTile * T - camX + 4, dy = y + h - 12;
      ctx.fillStyle = '#3a2416'; ctx.beginPath(); ctx.roundRect(dx - 0.8, dy - 0.8, 9.6, 12.8, [4, 4, 0, 0]); ctx.fill();
      const dg = ctx.createLinearGradient(dx, 0, dx + 8, 0);
      dg.addColorStop(0, '#6a4228'); dg.addColorStop(1, '#8a5a36');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.roundRect(dx, dy, 8, 12, [3.5, 3.5, 0, 0]); ctx.fill();
      ctx.fillStyle = '#d4af37'; ctx.beginPath(); ctx.arc(dx + 6.2, dy + 7, 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a89c8a'; ctx.fillRect(dx - 2, y + h, 12, 2); // marche
    }
    // Toit à deux pans avec tuiles et débord
    const ov = 4, peak = y - 7;
    const rg = ctx.createLinearGradient(0, peak, 0, wallTop);
    rg.addColorStop(0, roofLight); rg.addColorStop(1, roof);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(x - ov, wallTop + 2); ctx.lineTo(x + 4, peak); ctx.lineTo(x + w - 4, peak); ctx.lineTo(x + w + ov, wallTop + 2);
    ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = roofDark; ctx.lineWidth = 0.6;
    for (let ry = peak + 3; ry < wallTop + 2; ry += 3.2) { ctx.beginPath(); ctx.moveTo(x - ov, ry); ctx.lineTo(x + w + ov, ry); ctx.stroke(); }
    for (let ry = peak + 3, row = 0; ry < wallTop + 2; ry += 3.2, row++) {
      for (let rx = x - ov + (row % 2) * 2.5; rx < x + w + ov; rx += 5) { ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry - 3.2); ctx.stroke(); }
    }
    ctx.restore();
    ctx.fillStyle = roofDark; ctx.fillRect(x - ov, wallTop + 1, w + ov * 2, 1.6); // gouttière
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + 1, wallTop + 2.6, w - 2, 2); // ombre sous le toit
    // Cheminée qui fume
    const chx = x + w * (b.seed % 2 ? 0.25 : 0.72);
    ctx.fillStyle = '#7a6a5e'; ctx.fillRect(chx, peak - 2, 4, 6);
    ctx.fillStyle = '#5e5248'; ctx.fillRect(chx - 0.5, peak - 3, 5, 1.4);
    for (let i = 0; i < 3; i++) {
      const life = ((t / 2400) + i / 3) % 1;
      ctx.fillStyle = `rgba(220,220,220,${0.35 * (1 - life)})`;
      ctx.beginPath(); ctx.arc(chx + 2 + Math.sin(life * 4 + i) * 2 + life * 4, peak - 4 - life * 12, 1.5 + life * 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/** Tuiles prises en charge entièrement par ce module (le reste est dessiné par maps.js). */
export const TERRAIN_TILES = new Set(['.', ',', '=', '~', '#', 'f', 'h', 'd', 'D']);
/** Tuiles-objets posées sur l'herbe : on ne repeint pas leur fond. */
export const ON_GRASS = new Set(['F', 'l', 'B', 's', 'e', 'L', 'C', 'v', '"', '_', ':', '!', '|', '^']);

/** Couches du dessous (sol, chemins, eau, hautes herbes, fleurs). */
export function drawGround(ctx, map, camX, camY, w, h, t) {
  const view = [Math.floor(camX / T), Math.floor(camY / T), Math.floor((camX + w) / T), Math.floor((camY + h) / T)];
  fillGrass(ctx, camX, camY, w, h);
  drawWater(ctx, map, view, camX, camY, t);
  drawPaths(ctx, map, view, camX, camY);
  drawFlowers(ctx, map, view, camX, camY, t);
  drawTallGrass(ctx, map, view, camX, camY, t);
}

/** Couches du dessus (maisons, arbres) : dessinées après les objets du sol. */
export function drawAbove(ctx, map, camX, camY, w, h, t) {
  const view = [Math.floor(camX / T), Math.floor(camY / T), Math.floor((camX + w) / T), Math.floor((camY + h) / T)];
  drawHouses(ctx, map, camX, camY, t);
  drawTrees(ctx, map, view, camX, camY, t);
}
