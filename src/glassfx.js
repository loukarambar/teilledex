// Filtre « verre et liquide » des combats (WebGL).
// Le sprite vient de l'atlas (spritecache.js) ; un fragment shader y ajoute, dans l'espace du sprite :
//  - la réfraction du décor à travers le verre (image inversée d'un cylindre plein),
//  - un reflet d'environnement discret, un liseré de lumière et un éclat qui balaie le verre,
//  - l'ondulation du liquide (repérée par sa couleur), des caustiques et, pour les pétillants, des bulles,
//  - un voile de givre.
// Le résultat est rendu dans un canvas WebGL caché puis recopié dans le canvas 2D du jeu (drawImage),
// ce qui conserve la transformation, l'opacité et les filtres CSS du contexte appelant.
// Sans WebGL, drawGlassSprite renvoie false et l'appelant dessine le sprite normal.

import { spriteEntry, ctxScale, cacheEpoch } from './spritecache.js';

const GL_SIZE = 1024;

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); // v = 0 en haut
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uAtlas;
uniform sampler2D uBg;
uniform vec4 uCell;      // cellule dans la page d'atlas (uv)
uniform vec2 uTexel;     // taille d'un texel en uv locales
uniform float uAspect;   // largeur / hauteur de la cellule
uniform vec2 uFoot;      // pied du sprite (centre x, base y) en uv locales
uniform vec2 uBg0;       // coin haut-gauche du sprite dans la texture de fond
uniform vec2 uBgX;       // vecteur bord haut (uv de fond)
uniform vec2 uBgY;       // vecteur bord gauche (uv de fond)
uniform float uBgK;      // intensité de la réfraction (0 = pas de fond disponible)
uniform float uTime;
uniform float uSlosh;    // 0..1 : agitation du liquide
uniform float uFizz;     // 0..1 : bulles
uniform float uFrost;    // 0..1 : givre
uniform vec3 uLiquid;    // couleur du liquide (0..1)

vec4 tex(vec2 uv) {
  uv = clamp(uv, uTexel * 0.5, 1.0 - uTexel * 0.5);
  return texture2D(uAtlas, uCell.xy + uv * uCell.zw);
}
float liquidMask(vec4 c) {
  if (c.a < 0.55) return 0.0;
  return 1.0 - smoothstep(0.1, 0.3, distance(c.rgb / c.a, uLiquid));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 uv = vUv;
  vec4 c = tex(uv);
  float lm = liquidMask(c);

  // --- Liquide : ondulation interne (on ne déplace que du liquide vers du liquide) ---
  if (lm > 0.5) {
    float amp = 0.003 + 0.016 * uSlosh;
    vec2 d = vec2(sin(uv.y * 40.0 + uTime * 2.6) * 0.7, sin(uv.x * 28.0 + uTime * 3.3)) * amp;
    d.y += (uv.x - uFoot.x) * uSlosh * 0.05 * sin(uTime * 9.0);
    vec4 s = tex(uv + d);
    if (liquidMask(s) > 0.5) c = s;
    // Caustiques : filets de lumière qui dérivent dans le liquide
    float k = abs(sin(uv.x * uAspect * 34.0 + uTime * 1.7 + sin(uv.y * 23.0 - uTime * 1.2) * 2.2));
    c.rgb += pow(k, 10.0) * (0.12 + 0.2 * uSlosh) * c.a * lm;
  }

  // --- Bulles qui montent dans le liquide ---
  if (uFizz > 0.0 && lm > 0.5) {
    vec2 p = vec2(uv.x * uAspect, uv.y) * 26.0;
    float col = floor(p.x);
    p.y += uTime * (2.2 + hash(vec2(col, 3.0)) * 2.0);
    vec2 id = floor(p);
    vec2 f = fract(p) - 0.5;
    float h = hash(id);
    if (h > 0.62) {
      f.x += sin(uTime * 5.0 + h * 40.0) * 0.12;
      float r = 0.16 + 0.16 * fract(h * 13.0);
      float dd = length(f);
      float ring = smoothstep(r, r - 0.07, dd) - smoothstep(r - 0.07, r - 0.16, dd);
      float spec = smoothstep(r * 0.35, 0.0, length(f + vec2(r * 0.35, r * 0.35)));
      c.rgb += (ring * 0.4 + spec * 0.7) * uFizz * c.a;
    }
  }

  float a = c.a;
  float body = smoothstep(0.25, 0.8, a) * step(uv.y, uFoot.y - 0.01);

  // --- Réfraction du décor : à travers un cylindre plein, l'image se retourne et se resserre ---
  if (uBgK > 0.0) {
    vec2 r = uv;
    r.x = uFoot.x - (uv.x - uFoot.x) * 0.55;
    r.y += sin(uv.x * 22.0 + uTime) * 0.003;
    vec3 bg = texture2D(uBg, clamp(uBg0 + r.x * uBgX + r.y * uBgY, 0.0, 1.0)).rgb;
    float inside = smoothstep(0.03, 0.12, a) * step(uv.y, uFoot.y - 0.01);
    float k = uBgK * inside * (1.0 - a) * 0.9;
    c.rgb += bg * k;                       // le verre laisse voir le décor déformé
    c.a += k;
    c.rgb += bg * 0.09 * a * body;         // reflet d'environnement
  }

  // --- Lumière sur le verre : liseré côté gauche + éclat qui balaie ---
  float aL = tex(uv - vec2(uTexel.x * 3.0, 0.0)).a;
  float rim = clamp(a - aL, 0.0, 1.0) * body;
  float band = uv.x * uAspect + uv.y * 0.32 - (fract(uTime * 0.14) * 2.6 - 0.8);
  float sweep = (smoothstep(0.05, 0.0, abs(band)) * 0.4 + smoothstep(0.16, 0.0, abs(band)) * 0.12) * body;
  c.rgb += (rim * 0.35 + sweep) * a;

  // --- Givre : cristaux granuleux qui blanchissent le verre ---
  if (uFrost > 0.0) {
    float n = hash(floor(uv * vec2(90.0 * uAspect, 90.0)));
    float fr = uFrost * (0.45 + 0.4 * n) * body;
    c.rgb = mix(c.rgb, vec3(0.88, 0.95, 1.0) * c.a, fr);
  }

  gl_FragColor = vec4(min(c.rgb, vec3(c.a)), c.a);
}`;

let gl = null, prog = null, loc = null, failed = false;
const pageTex = new Map(); // canvas de page → { tex, version, epoch }
let bgTex = null, bgCanvas = null, bgCtx = null;

function init() {
  if (gl || failed) return !!gl;
  try {
    const canvas = Object.assign(document.createElement('canvas'), { width: GL_SIZE, height: GL_SIZE });
    gl = canvas.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, alpha: true });
    if (!gl) throw new Error('WebGL indisponible');
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    loc = {};
    for (const n of ['uAtlas', 'uBg', 'uCell', 'uTexel', 'uAspect', 'uFoot', 'uBg0', 'uBgX', 'uBgY', 'uBgK', 'uTime', 'uSlosh', 'uFizz', 'uFrost', 'uLiquid']) loc[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(loc.uAtlas, 0);
    gl.uniform1i(loc.uBg, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    bgTex = makeTex();
    bgCanvas = document.createElement('canvas');
    bgCtx = bgCanvas.getContext('2d');
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; failed = true; pageTex.clear(); });
    return true;
  } catch (err) {
    console.warn('[glassfx] désactivé :', err.message);
    gl = null; failed = true;
    return false;
  }
}

function makeTex() {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/** Texture GL d'une page d'atlas, ré-envoyée seulement si la page a reçu de nouveaux sprites. */
function bindPage(pg) {
  let rec = pageTex.get(pg.canvas);
  if (rec && rec.epoch !== cacheEpoch) { gl.deleteTexture(rec.tex); pageTex.delete(pg.canvas); rec = null; }
  if (!rec) { rec = { tex: makeTex(), version: -1, epoch: cacheEpoch }; pageTex.set(pg.canvas, rec); }
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, rec.tex);
  if (rec.version !== pg.version) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pg.canvas);
    rec.version = pg.version;
  }
}

/** Envoie au GPU les pages d'atlas en attente (préchargement avant un combat). */
export function uploadAtlas(pages) {
  if (!init()) return;
  for (const pg of pages) bindPage(pg);
}

const hexRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const rgbCache = new Map();

/**
 * Dessine le sprite avec le filtre verre/liquide. Même repère que drawCreatureSprite.
 * o : { time (s), slosh 0..1, fizz 0..1, frost 0..1, liquid '#rrggbb', refract 0..1 }
 * Renvoie false si l'effet n'est pas disponible (l'appelant dessine alors le sprite normal).
 */
export function drawGlassSprite(ctx, id, cx, baseY, h, o = {}) {
  if (!init()) return false;
  const e = spriteEntry(id, h * ctxScale(ctx));
  if (!e) return false;
  const { b, pg } = e;
  const k = Math.min(1, GL_SIZE / Math.max(e.sw, e.sh));
  const dw = Math.max(1, Math.round(e.sw * k)), dh = Math.max(1, Math.round(e.sh * k));
  const lx = cx + b.x * h, ly = baseY + b.y * h, lw = e.sw * (h / e.q), lh = e.sh * (h / e.q);

  gl.useProgram(prog);
  bindPage(pg);
  gl.uniform4f(loc.uCell, e.sx / pg.canvas.width, e.sy / pg.canvas.height, e.sw / pg.canvas.width, e.sh / pg.canvas.height);
  gl.uniform2f(loc.uTexel, 1 / e.sw, 1 / e.sh);
  gl.uniform1f(loc.uAspect, e.sw / e.sh);
  gl.uniform2f(loc.uFoot, -b.x / b.w, -b.y / b.h);

  // Décor derrière le sprite : copie (demi-résolution) de la zone du canvas principal qu'il recouvre
  let bgK = 0;
  const main = ctx.canvas;
  if ((o.refract ?? 1) > 0 && main) {
    const m = ctx.getTransform();
    const P = (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
    const p0 = P(lx, ly), px = P(lx + lw, ly), py = P(lx, ly + lh), p3 = P(lx + lw, ly + lh);
    const xs = [p0[0], px[0], py[0], p3[0]], ys = [p0[1], px[1], py[1], p3[1]];
    const ax = Math.max(0, Math.floor(Math.min(...xs))), ay = Math.max(0, Math.floor(Math.min(...ys)));
    const bx = Math.min(main.width, Math.ceil(Math.max(...xs))), by = Math.min(main.height, Math.ceil(Math.max(...ys)));
    const aw = bx - ax, ah = by - ay;
    if (aw > 4 && ah > 4) {
      const cw = Math.max(1, Math.ceil(aw / 2)), ch = Math.max(1, Math.ceil(ah / 2));
      if (bgCanvas.width < cw || bgCanvas.height < ch) { bgCanvas.width = Math.max(cw, bgCanvas.width); bgCanvas.height = Math.max(ch, bgCanvas.height); }
      bgCtx.drawImage(main, ax, ay, aw, ah, 0, 0, cw, ch);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, bgTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bgCanvas);
      const sx = cw / bgCanvas.width / aw, sy = ch / bgCanvas.height / ah;
      gl.uniform2f(loc.uBg0, (p0[0] - ax) * sx, (p0[1] - ay) * sy);
      gl.uniform2f(loc.uBgX, (px[0] - p0[0]) * sx, (px[1] - p0[1]) * sy);
      gl.uniform2f(loc.uBgY, (py[0] - p0[0]) * sx, (py[1] - p0[1]) * sy);
      bgK = o.refract ?? 1;
    }
  }
  gl.uniform1f(loc.uBgK, bgK);
  gl.uniform1f(loc.uTime, o.time ?? performance.now() / 1000);
  gl.uniform1f(loc.uSlosh, o.slosh ?? 0);
  gl.uniform1f(loc.uFizz, o.fizz ?? 0);
  gl.uniform1f(loc.uFrost, o.frost ?? 0);
  const liq = o.liquid ?? '#e0a040';
  let rgb = rgbCache.get(liq);
  if (!rgb) { rgb = hexRgb(liq); rgbCache.set(liq, rgb); }
  gl.uniform3f(loc.uLiquid, rgb[0], rgb[1], rgb[2]);

  gl.viewport(0, 0, dw, dh);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.drawImage(gl.canvas, 0, GL_SIZE - dh, dw, dh, lx, ly, lw, lh);
  return true;
}
