// Primitives d'interface dessinées sur le canvas (panneaux, texte, menus, barres de PV).
// Système « Comptoir de nuit », maquetté dans Figma (fichier « TeilleDex — UI Kit ») :
// un seul thème sombre, l'or réservé à la sélection et aux titres, grille de 4 px.
import { drawIcon } from './icons.js';
import { sfx } from './sfx.js';

export const W = 320;
export const H = 240;

export const FONT = '"Inter", -apple-system, "Segoe UI", system-ui, sans-serif';
export const SERIF = '"Playfair Display", "Iowan Old Style", "Palatino", Georgia, serif';

/** Jetons de couleur (mêmes noms que les variables Figma). */
export const C = {
  base: '#0F0C12', panel: '#1A1520', raised: '#251E2C', line: '#3A3044',
  gold: '#E2BE72', goldDeep: '#A9823A',
  text: '#F5EDDD', text2: '#C3B7A6', muted: '#857A8E',
  hp: '#6FCF86', warn: '#F2C14E', danger: '#EE6B5B', xp: '#6BB8FF',
};
const INK = C.text;
export const CREAM = C.text;
export const GOLD = C.gold;

function shadow(ctx, blur = 8, y = 2, a = 0.45) {
  ctx.shadowColor = `rgba(0,0,0,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = y;
}

/** Carte (contenu des écrans plein écran) : surface en relief, bordure fine. */
export function box(ctx, x, y, w, h, selected = false) {
  ctx.save();
  if (selected) { ctx.shadowColor = 'rgba(226,190,114,.35)'; ctx.shadowBlur = 6; } else shadow(ctx, 4, 1, 0.3);
  ctx.fillStyle = C.raised;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = selected ? C.gold : C.line;
  ctx.lineWidth = selected ? 0.9 : 0.6;
  ctx.beginPath(); ctx.roundRect(x + 0.4, y + 0.4, w - 0.8, h - 0.8, 4); ctx.stroke();
}

/** Panneau HUD (dialogues, menus) : verre fumé sombre, bordure fine, léger reflet en haut. */
export function glass(ctx, x, y, w, h, r = 5) {
  ctx.save();
  shadow(ctx);
  ctx.fillStyle = 'rgba(26,21,32,.95)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(245,237,221,.07)';
  ctx.fillRect(x + r, y + 0.6, w - 2 * r, 0.6);
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.roundRect(x + 0.35, y + 0.35, w - 0.7, h - 0.7, r); ctx.stroke();
}

/** Ligne sélectionnée d'une liste : fond doré léger + curseur à gauche. */
export function selection(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(226,190,114,.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.beginPath(); ctx.roundRect(x, y + h / 2 - 3.5, 1.8, 7, 0.9); ctx.fill();
}

/** Puce colorée (profil, statut). Renvoie sa largeur. */
export function chip(ctx, label, x, y, color, txt = C.text, size = 5) {
  const s = String(label).toUpperCase();
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.letterSpacing = '0.4px';
  const w = ctx.measureText(s).width + 8;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, w, size + 4, 3); ctx.fill();
  ctx.fillStyle = txt; ctx.textBaseline = 'top';
  ctx.fillText(s, x + 4, y + 2.2);
  ctx.letterSpacing = '0px';
  return w;
}

/** Barre de progression arrondie (piste sombre, remplissage + brillance). */
export function bar(ctx, x, y, w, k, color, h = 4) {
  k = Math.max(0, Math.min(1, k));
  ctx.fillStyle = 'rgba(15,12,18,.85)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  if (k <= 0) return;
  const fw = Math.max(h, w * k);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, fw, h, h / 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.2)';
  ctx.beginPath(); ctx.roundRect(x, y, fw, h / 2, [h / 2, h / 2, 0, 0]); ctx.fill();
}

/** Couleur de PV selon la proportion restante. */
export function hpColor(k) { return k > 0.5 ? C.hp : k > 0.2 ? C.warn : C.danger; }

/** Touche (« keycap ») suivie de son action. Renvoie la largeur totale. */
export function keycap(ctx, key, label, x, y) {
  ctx.font = `700 5.5px ${FONT}`;
  const kw = ctx.measureText(key).width + 6;
  ctx.fillStyle = C.raised;
  ctx.beginPath(); ctx.roundRect(x, y, kw, 9, 2.5); ctx.fill();
  ctx.strokeStyle = C.line; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.roundRect(x + 0.3, y + 0.3, kw - 0.6, 8.4, 2.5); ctx.stroke();
  ctx.fillStyle = C.text2; ctx.textBaseline = 'top';
  ctx.fillText(key, x + 3, y + 1.9);
  if (!label) return kw;
  ctx.font = `500 6px ${FONT}`;
  ctx.fillStyle = C.muted;
  ctx.fillText(label, x + kw + 3, y + 1.6);
  return kw + 3 + ctx.measureText(label).width;
}

/**
 * Légende de commandes. Accepte « Touche : action · Touche : action » ;
 * les morceaux sans « : » s'affichent en texte simple.
 */
export function keyHints(ctx, hint, x, y, maxX = W - 8) {
  let cx = x;
  for (const part of String(hint).split(' · ')) {
    const m = part.match(/^(.+?) : (.+)$/) ?? part.match(/^([◀▶▲▼][◀▶▲▼ ]*?)\s+([^◀▶▲▼].*)$/);
    let w;
    ctx.font = `500 6px ${FONT}`;
    const need = m ? ctx.measureText(m[1]).width + ctx.measureText(m[2]).width + 14 : ctx.measureText(part).width;
    if (cx + need > maxX) break;
    if (m) w = keycap(ctx, m[1], m[2], cx, y);
    else { text(ctx, part, cx, y + 1.6, C.muted, 6, 500); w = ctx.measureText(part).width; }
    cx += w + 8;
  }
}

export function text(ctx, str, x, y, color = INK, size = 8, weight = 500, font = FONT) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textBaseline = 'top';
  ctx.fillText(str, x, y);
}

/** Coupe un texte en lignes selon une largeur max (en pixels). */
export function wrap(ctx, str, maxW, size = 8) {
  ctx.font = `500 ${size}px ${FONT}`;
  const lines = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    lines.push(line);
  }
  return lines;
}

// Texte qui s'écrit lettre à lettre. L'état ne sert qu'à l'affichage : il est indexé sur la phrase en cours.
const typing = { str: null, start: 0, skip: false, blips: 0 };
const TYPE_SPEED = 75; // caractères par seconde

/**
 * Entrée pendant un dialogue : renvoie true si la phrase est entièrement affichée (on peut passer à la
 * suite) ; sinon termine l'affichage d'un coup et renvoie false.
 */
export function dialogAdvance(str) {
  const s = String(str);
  if (typing.str === s && (typing.skip || (performance.now() - typing.start) / 1000 * TYPE_SPEED >= s.length)) return true;
  typing.str = s; typing.skip = true;
  return false;
}

/** Boîte de dialogue. opts.instant : texte affiché d'un coup (menus de combat, descriptions). */
export function dialogBox(ctx, str, opts = {}) {
  str = String(str);
  const y = H - 56;
  glass(ctx, 6, y, W - 12, 50);
  const now = performance.now();
  if (typing.str !== str) Object.assign(typing, { str, start: now, skip: false, blips: 0 });
  // « Nom : texte » → le nom passe dans une étiquette posée sur le bord du panneau
  const m = str.match(/^([^:]{2,28}) : ([\s\S]*)$/);
  let body = str;
  if (m) {
    body = m[2];
    ctx.font = `700 7px ${SERIF}`;
    const tw = ctx.measureText(m[1]).width + 12;
    ctx.fillStyle = C.raised;
    ctx.beginPath(); ctx.roundRect(14, y - 7, tw, 12, 3); ctx.fill();
    ctx.strokeStyle = C.goldDeep; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.roundRect(14.35, y - 6.65, tw - 0.7, 11.3, 3); ctx.stroke();
    text(ctx, m[1], 20, y - 4.6, C.gold, 7, 700, SERIF);
  }
  const width = opts.width ?? W - 36;
  const full = opts.instant || typing.skip;
  let left = full ? Infinity : Math.floor(((now - typing.start) / 1000) * (opts.speed ?? TYPE_SPEED));
  const done = left >= body.length;
  if (!done && left > typing.blips + 3) { typing.blips = left; sfx('text'); }
  wrap(ctx, body, width, 8).slice(0, 4).forEach((l, i) => {
    if (left <= 0) return;
    const second = opts.instant && i > 0; // texte d'aide (combat) : lignes suivantes plus discrètes
    text(ctx, left >= l.length ? l : l.slice(0, left), 16, y + (m ? 11 : 9) + i * 10, second ? C.text2 : C.text, second ? 7 : 8, i === 0 && opts.instant ? 600 : 500);
    left -= l.length + 1;
  });
  if (!done || opts.instant) return;
  // Indicateur « suite » qui pulse doucement
  const a = 0.55 + Math.sin(now / 260) * 0.4;
  ctx.fillStyle = `rgba(226,190,114,${a})`;
  ctx.beginPath();
  const bobY = Math.sin(now / 200) * 0.8;
  ctx.moveTo(W - 24, H - 16 + bobY); ctx.lineTo(W - 17, H - 16 + bobY); ctx.lineTo(W - 20.5, H - 11 + bobY);
  ctx.fill();
}

/**
 * Menu vertical (HUD). options : chaînes, ou objets { label, icon } (icône Lucide).
 * La ligne sélectionnée reçoit un fond doré léger et un curseur à gauche.
 */
export function menu(ctx, x, y, w, options, index, lineH = 13) {
  glass(ctx, x, y, w, options.length * lineH + 8);
  options.forEach((o, i) => {
    const label = typeof o === 'string' ? o : o.label;
    const icon = typeof o === 'string' ? null : o.icon;
    const ly = y + 4 + i * lineH;
    const sel = i === index;
    if (sel) selection(ctx, x + 3, ly, w - 6, lineH);
    let tx = x + 9;
    if (icon) { drawIcon(ctx, icon, tx, ly + lineH / 2 - 4.2, 8.5, sel ? C.gold : C.muted); tx += 13; }
    text(ctx, label, tx, ly + lineH / 2 - 4.4, sel ? C.text : C.text2, 7.6, sel ? 600 : 500);
  });
}

/** Barre de PV avec libellé « PV » à gauche. */
export function hpBar(ctx, x, y, w, hp, max, labelColor = C.muted) {
  const r = Math.max(0, Math.min(1, hp / max));
  text(ctx, 'PV', x - 11, y - 0.6, labelColor, 5, 700);
  bar(ctx, x, y, w, r, hpColor(r), 4);
}

/** Plaque de nom de lieu, en haut à gauche. */
export function nameplate(ctx, label, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 7.5px ${SERIF}`;
  const w = ctx.measureText(label).width + 20;
  glass(ctx, 8, 8, w, 15, 4);
  ctx.fillStyle = C.gold;
  ctx.beginPath(); ctx.roundRect(14, 14.5, 2, 2, 1); ctx.fill();
  text(ctx, label, 20, 11.2, C.text, 7.5, 700, SERIF);
  ctx.restore();
}

/** Vignettage : assombrit doucement les bords de l'écran. */
export function vignette(ctx, strength = 0.42) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(8,4,10,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

export function moveIndex(input, index, count) {
  let next = index;
  if (input.wasPressed('up')) next = (index + count - 1) % count;
  else if (input.wasPressed('down')) next = (index + 1) % count;
  if (next !== index) sfx('move');
  return next;
}
