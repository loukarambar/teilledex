// Atlas de sprites : les bouteilles et cocktails sont dessinés en vectoriel (des centaines de chemins
// et dégradés chacun). On les rastérise une fois, à la résolution réelle de l'écran, dans de grandes
// pages de texture (rangement en étagères), puis on les recopie d'un seul drawImage par frame.
// Les pages servent aussi de textures WebGL au filtre verre/liquide (glassfx.js).

import { drawCreatureSpriteDirect } from './sprites.js';

const PAGE = 2048;           // taille d'une page d'atlas (px)
const MAX_PAGES = 6;         // au-delà, on vide tout et on reconstruit à la demande
const BUCKET = 8;            // hauteur rendue arrondie au multiple de 8 px supérieur
const MAX_SPRITE_PX = 1024;  // garde-fou : au-delà on dessine en direct

let deviceScale = 1;
/** Appelé par la boucle principale quand le canvas change de résolution. */
export function setDeviceScale(s) {
  if (Math.abs(s - deviceScale) > 1e-3) { deviceScale = s; clearSpriteCache(); }
}
export const getDeviceScale = () => deviceScale;

// ---------- Boîtes englobantes (en unités de h, mesurées une fois par espèce) ----------
const bounds = new Map();
let probe = null;
function measure(id) {
  let b = bounds.get(id);
  if (b) return b;
  const REF = 100, L = 130, T = 180, B = 50;
  probe ??= Object.assign(document.createElement('canvas'), { width: L * 2, height: T + B });
  const p = probe.getContext('2d', { willReadFrequently: true });
  p.setTransform(1, 0, 0, 1, 0, 0);
  p.clearRect(0, 0, probe.width, probe.height);
  drawCreatureSpriteDirect(p, id, L, T, REF);
  const { data, width, height } = p.getImageData(0, 0, probe.width, probe.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < 0) { x0 = L - 40; x1 = L + 40; y0 = T - 110; y1 = T + 10; } // sprite vide : boîte par défaut
  const pad = 4; // marge pour l'anticrénelage et les traits fins
  b = { x: (x0 - pad - L) / REF, y: (y0 - pad - T) / REF, w: (x1 - x0 + 1 + pad * 2) / REF, h: (y1 - y0 + 1 + pad * 2) / REF };
  bounds.set(id, b);
  return b;
}

// ---------- Pages d'atlas (rangement en étagères) ----------
const pages = [];
const entries = new Map();

function newPage() {
  const canvas = Object.assign(document.createElement('canvas'), { width: PAGE, height: PAGE });
  const page = { canvas, ctx: canvas.getContext('2d'), shelfY: 0, shelfH: 0, cursorX: 0, version: 0, id: pages.length };
  pages.push(page);
  return page;
}

function allocate(w, h) {
  for (const pg of pages) {
    if (pg.cursorX + w <= PAGE && pg.shelfY + h <= PAGE && h <= pg.shelfH * 1.35 + 1) {
      const r = { pg, x: pg.cursorX, y: pg.shelfY }; pg.cursorX += w + 1; pg.shelfH = Math.max(pg.shelfH, h); return r;
    }
    const ny = pg.shelfY + pg.shelfH + 1;
    if (ny + h <= PAGE && w <= PAGE) {
      pg.shelfY = ny; pg.shelfH = h; pg.cursorX = w + 1; return { pg, x: 0, y: ny };
    }
  }
  if (pages.length >= MAX_PAGES) { clearSpriteCache(); }
  const pg = newPage();
  pg.shelfH = h; pg.cursorX = w + 1;
  return { pg, x: 0, y: 0 };
}

export function clearSpriteCache() {
  pages.length = 0;
  entries.clear();
  cacheEpoch++;
}
/** Change à chaque purge complète : glassfx.js s'en sert pour invalider ses textures. */
export let cacheEpoch = 0;

/**
 * Entrée d'atlas d'une espèce pour une hauteur rendue (en px réels).
 * Renvoie { pg, sx, sy, sw, sh, b } ou null si le sprite est trop grand pour l'atlas.
 */
export function spriteEntry(id, pxH) {
  const q = Math.max(BUCKET, Math.ceil(pxH / BUCKET) * BUCKET);
  if (q > MAX_SPRITE_PX) return null;
  const key = `${id}|${q}`;
  let e = entries.get(key);
  if (e) return e;
  const b = measure(id);
  const sw = Math.ceil(b.w * q), sh = Math.ceil(b.h * q);
  const { pg, x, y } = allocate(sw, sh);
  const c = pg.ctx;
  c.save();
  c.beginPath(); c.rect(x, y, sw, sh); c.clip();
  // Origine du sprite (pied de la bouteille) dans la cellule
  c.setTransform(1, 0, 0, 1, x - b.x * q, y - b.y * q);
  drawCreatureSpriteDirect(c, id, 0, 0, q);
  c.restore();
  pg.version++;
  e = { pg, sx: x, sy: y, sw, sh, b, q };
  entries.set(key, e);
  return e;
}

/** Échelle (px réels par unité logique) de la transformation courante du contexte. */
export function ctxScale(ctx) {
  const m = ctx.getTransform();
  return Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d));
}

/** Remplace drawCreatureSprite : même signature, un seul drawImage depuis l'atlas. */
export function drawCreatureSprite(ctx, id, cx, baseY, h) {
  const e = h > 0 ? spriteEntry(id, h * ctxScale(ctx)) : null;
  if (!e) { drawCreatureSpriteDirect(ctx, id, cx, baseY, h); return; }
  const { b } = e;
  ctx.drawImage(e.pg.canvas, e.sx, e.sy, e.sw, e.sh, cx + b.x * h, baseY + b.y * h, e.sw * (h / e.q), e.sh * (h / e.q));
}

/** Préchargement : rastérise d'avance les sprites aux tailles données (hauteurs logiques). */
export function warmSprites(ids, heights) {
  for (const id of ids) for (const h of heights) spriteEntry(id, h * deviceScale);
}

export const atlasPages = () => pages;
/** Boîte englobante d'une espèce, en unités de h (x, y depuis le pied ; y négatif vers le haut). */
export const spriteBounds = (id) => measure(id);
