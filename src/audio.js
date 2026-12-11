import { isMuted, onMute } from './sfx.js';
// Musiques : une seule piste à la fois, en boucle, avec fondu enchaîné.
const TRACKS = {
  home: 'assets/music/pixel-quest.mp3', // « Pixel Quest » : musique d'exploration
  fight: 'fight music.mp3',
  intro: 'assets/music/bouteille-en-l-air.mp3', // « Bouteille en l'air » : musique de l'introduction
};
const VOLUME = 0.5;
// Touche N : coupe seulement les musiques (les bruitages restent). Touche M (sfx.js) : coupe tout.
let musicOff = false;
try { musicOff = localStorage.getItem('teilledex.musique') === '0'; } catch { /* stockage indisponible */ }
const target = () => (isMuted() || musicOff ? 0 : VOLUME);
export const isMusicOff = () => musicOff;
export function toggleMusic() {
  musicOff = !musicOff;
  try { localStorage.setItem('teilledex.musique', musicOff ? '0' : '1'); } catch { /* rien */ }
  if (current) fade(current, target());
  return musicOff;
}
const FADE_MS = 400;

const players = Object.fromEntries(
  Object.entries(TRACKS).map(([k, file]) => {
    const a = new Audio(encodeURI(file));
    a.loop = true;
    a.preload = 'auto';
    a.volume = 0;
    return [k, a];
  }),
);
let current = null;

function fade(a, to, done) {
  // Un seul fondu actif par piste : un nouveau fondu annule le précédent.
  const token = (a.fadeToken = (a.fadeToken ?? 0) + 1);
  const from = a.volume, start = performance.now();
  const step = (now) => {
    if (a.fadeToken !== token) return;
    // rAF peut fournir un horodatage légèrement antérieur à `start` : on borne entre 0 et 1.
    const r = Math.max(0, Math.min(1, (now - start) / FADE_MS));
    a.volume = Math.max(0, Math.min(1, from + (to - from) * r));
    if (r < 1) requestAnimationFrame(step); else done?.();
  };
  requestAnimationFrame(step);
}

/** Lance une piste ('home' | 'fight'). Doit suivre une action du joueur (règle d'autoplay des navigateurs). */
export function playMusic(name, { restart = false } = {}) {
  const next = players[name];
  if (!next || (current === next && !restart)) return;
  if (current && current !== next) {
    const old = current;
    fade(old, 0, () => { if (old !== current) old.pause(); });
  }
  current = next;
  if (restart) next.currentTime = 0;
  next.play().then(() => fade(next, target())).catch(() => { /* lecture bloquée : on réessaiera au prochain appel */ });
}

/** Arrête la musique en cours (fondu), sans en lancer d'autre. */
export function stopMusic() {
  if (!current) return;
  const old = current;
  current = null;
  fade(old, 0, () => { if (old !== current) { old.pause(); old.currentTime = 0; } });
}

// Touche M : le son coupé coupe aussi la musique.
onMute(() => { if (current) fade(current, target()); });
