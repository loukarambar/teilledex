// Entrées : clavier, manette (API Gamepad) et boutons tactiles à l'écran, fusionnés.
// Deux notions : état maintenu (déplacement) et appui ponctuel (menus), vu par un seul pas de jeu.
import { unlockAudio } from './sfx.js';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', KeyZ: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', KeyQ: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Enter: 'ok', Space: 'ok',
  Escape: 'back', KeyX: 'back', Backspace: 'back',
  KeyM: 'mute',
  KeyN: 'music',
  KeyV: 'view',
  KeyF: 'fast',
};

// Manette (disposition standard) : A valide, B retour, Start ouvre le menu, Y accélère les combats,
// Select coupe les musiques ; croix et stick gauche pour se déplacer.
const PAD_BUTTONS = { 0: 'ok', 1: 'back', 9: 'back', 3: 'fast', 8: 'music', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const STICK = 0.5;

const keys = new Set(), pad = new Set(), touch = new Set();
let pressed = new Set();

function press(k, set) {
  const was = keys.has(k) || pad.has(k) || touch.has(k);
  set.add(k);
  if (!was) pressed.add(k);
}

window.addEventListener('keydown', (e) => {
  // Saisie d'un texte (prénom) : les lettres et l'espace ne servent pas de commandes
  if (input.typing && e.key.length === 1) return;
  const k = KEYMAP[e.code];
  if (!k) return;
  unlockAudio(); // les navigateurs n'autorisent le son qu'après un premier geste
  e.preventDefault();
  press(k, keys);
});
window.addEventListener('keyup', (e) => {
  const k = KEYMAP[e.code];
  if (k) keys.delete(k);
});
window.addEventListener('blur', () => { keys.clear(); touch.clear(); });

/** Lit les manettes branchées (appelé à chaque image). */
function pollPads() {
  const pads = navigator.getGamepads?.() ?? [];
  const now = new Set();
  for (const gp of pads) {
    if (!gp) continue;
    gp.buttons.forEach((b, i) => { if ((b.pressed || b.value > 0.5) && PAD_BUTTONS[i]) now.add(PAD_BUTTONS[i]); });
    const [ax, ay] = gp.axes;
    if (Math.abs(ax) > STICK || Math.abs(ay) > STICK) {
      if (Math.abs(ax) >= Math.abs(ay)) now.add(ax > 0 ? 'right' : 'left'); else now.add(ay > 0 ? 'down' : 'up');
    }
  }
  for (const k of now) if (!pad.has(k)) { unlockAudio(); press(k, pad); }
  for (const k of [...pad]) if (!now.has(k)) pad.delete(k);
}

/** Boutons tactiles (index.html, data-key="…") : maintien pendant le contact du doigt. */
function bindTouch() {
  for (const el of document.querySelectorAll('[data-key]')) {
    const k = el.dataset.key;
    const down = (e) => { e.preventDefault(); el.classList.add('on'); unlockAudio(); press(k, touch); el.setPointerCapture?.(e.pointerId); };
    const up = (e) => { e.preventDefault(); el.classList.remove('on'); touch.delete(k); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindTouch); else bindTouch();

export const input = {
  typing: false,
  isHeld: (k) => keys.has(k) || pad.has(k) || touch.has(k),
  wasPressed: (k) => pressed.has(k),
  /** À appeler avant chaque série de pas de jeu : lit les manettes. */
  poll: pollPads,
  endFrame: () => (pressed = new Set()),
  hasPad: () => (navigator.getGamepads?.() ?? []).some(Boolean),
};
