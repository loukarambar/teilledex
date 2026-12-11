// Bruitages synthétisés (Web Audio) : aucun fichier son, tout est fabriqué à la volée.
// sfx('nom') joue un bruitage ; toggleMute() coupe ou remet tout le son (bruitages et musique).
let ac = null;
let master = null;
let muted = false;
try { muted = localStorage.getItem('teilledex.muet') === '1'; } catch { /* stockage indisponible */ }
const muteListeners = [];

function ctx() {
  if (typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') return null;
  if (!ac) {
    ac = new (window.AudioContext ?? window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = 0.32;
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}

/** Note simple : oscillateur + enveloppe. freq peut glisser vers `to`. */
function tone(a, { f, to = null, at = 0, dur = 0.1, type = 'square', vol = 0.5, attack = 0.004 }) {
  const t0 = a.currentTime + at;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

let noiseBuf = null;
/** Souffle filtré (impacts, pas dans l'herbe, vapeur). */
function noise(a, { at = 0, dur = 0.12, vol = 0.4, f = 1200, to = null, q = 0.8, type = 'bandpass' }) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = a.currentTime + at;
  const src = a.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const flt = a.createBiquadFilter(); flt.type = type; flt.Q.value = q;
  flt.frequency.setValueAtTime(f, t0);
  if (to) flt.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(flt).connect(g).connect(master);
  src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.02);
}

/** Petite mélodie : suite de [fréquence, durée]. */
function tune(a, notes, { type = 'triangle', vol = 0.45, at = 0, gap = 1 } = {}) {
  let t = at;
  for (const [f, d] of notes) {
    if (f) tone(a, { f, at: t, dur: d * 1.6, type, vol });
    t += d * gap;
  }
}

const N = { C4: 262, D4: 294, E4: 330, F4: 349, G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, B5: 988, C6: 1047, E6: 1319, G6: 1568 };

const SOUNDS = {
  // Interface
  move: (a) => tone(a, { f: 880, dur: 0.035, type: 'triangle', vol: 0.25 }),
  ok: (a) => { tone(a, { f: 660, dur: 0.05, type: 'triangle', vol: 0.3 }); tone(a, { f: 990, at: 0.04, dur: 0.07, type: 'triangle', vol: 0.3 }); },
  back: (a) => tone(a, { f: 520, to: 330, dur: 0.08, type: 'triangle', vol: 0.28 }),
  open: (a) => { tone(a, { f: 440, dur: 0.05, type: 'triangle', vol: 0.25 }); tone(a, { f: 660, at: 0.045, dur: 0.05, type: 'triangle', vol: 0.25 }); tone(a, { f: 880, at: 0.09, dur: 0.08, type: 'triangle', vol: 0.25 }); },
  text: (a) => tone(a, { f: 720 + Math.random() * 80, dur: 0.018, type: 'square', vol: 0.07 }),
  deny: (a) => { tone(a, { f: 180, dur: 0.09, type: 'square', vol: 0.25 }); tone(a, { f: 150, at: 0.1, dur: 0.12, type: 'square', vol: 0.25 }); },
  // Monde
  bump: (a) => tone(a, { f: 110, to: 70, dur: 0.07, type: 'sine', vol: 0.5 }),
  grass: (a) => noise(a, { dur: 0.09, vol: 0.12, f: 3800, to: 2200, q: 1.2 }),
  splash: (a) => noise(a, { dur: 0.16, vol: 0.2, f: 900, to: 2600, q: 0.7 }),
  door: (a) => { noise(a, { dur: 0.22, vol: 0.2, f: 500, to: 1800 }); tone(a, { f: 200, to: 320, dur: 0.18, type: 'sine', vol: 0.25 }); },
  pickup: (a) => tune(a, [[N.E5, 0.06], [N.G5, 0.06], [N.C6, 0.12]], { vol: 0.4 }),
  alert: (a) => { tone(a, { f: 1175, dur: 0.07, type: 'square', vol: 0.3 }); tone(a, { f: 1568, at: 0.08, dur: 0.16, type: 'square', vol: 0.3 }); },
  encounter: (a) => { for (let i = 0; i < 4; i++) tone(a, { f: 300 + i * 160, to: 700 + i * 200, at: i * 0.09, dur: 0.09, type: 'sawtooth', vol: 0.18 }); noise(a, { at: 0.3, dur: 0.35, vol: 0.22, f: 400, to: 5000 }); },
  heal: (a) => tune(a, [[N.C5, 0.09], [N.E5, 0.09], [N.G5, 0.09], [N.C6, 0.09], [N.G5, 0.09], [N.C6, 0.22]], { vol: 0.35 }),
  quest: (a) => tune(a, [[N.G4, 0.1], [N.C5, 0.1], [N.E5, 0.1], [N.G5, 0.24]], { vol: 0.4 }),
  medal: (a) => { tune(a, [[N.C5, 0.08], [N.E5, 0.08], [N.G5, 0.08], [N.C6, 0.1], [0, 0.04], [N.G5, 0.08], [N.C6, 0.3]], { vol: 0.42 }); tone(a, { f: N.E6, at: 0.5, dur: 0.5, type: 'sine', vol: 0.18 }); },
  rare: (a) => { for (let i = 0; i < 6; i++) tone(a, { f: [N.C6, N.E6, N.G6, N.E6, N.G6, 2093][i], at: i * 0.07, dur: 0.22, type: 'sine', vol: 0.22 }); },
  steam: (a) => noise(a, { dur: 0.9, vol: 0.3, f: 2500, to: 6000, q: 0.5 }),
  ice: (a) => { tone(a, { f: 2200, to: 1400, dur: 0.12, type: 'sine', vol: 0.15 }); noise(a, { dur: 0.08, vol: 0.1, f: 6000 }); },
  chain: (a) => tune(a, [[N.A5, 0.05], [N.C6, 0.05], [N.E6, 0.1]], { type: 'square', vol: 0.18 }),
  // Combat
  hit: (a) => { noise(a, { dur: 0.12, vol: 0.5, f: 900, to: 200, q: 0.6 }); tone(a, { f: 160, to: 60, dur: 0.12, type: 'sine', vol: 0.6 }); },
  superhit: (a) => { noise(a, { dur: 0.2, vol: 0.6, f: 1600, to: 200, q: 0.5 }); tone(a, { f: 220, to: 50, dur: 0.2, type: 'sawtooth', vol: 0.45 }); tone(a, { f: 1320, at: 0.03, dur: 0.12, type: 'square', vol: 0.14 }); },
  weakhit: (a) => { noise(a, { dur: 0.07, vol: 0.3, f: 500, q: 1 }); tone(a, { f: 120, dur: 0.06, type: 'sine', vol: 0.4 }); },
  miss: (a) => noise(a, { dur: 0.18, vol: 0.18, f: 3000, to: 800, q: 2 }),
  swing: (a) => noise(a, { dur: 0.14, vol: 0.16, f: 600, to: 3200, q: 1.5 }),
  status: (a) => { tone(a, { f: 500, to: 250, dur: 0.25, type: 'sawtooth', vol: 0.2 }); tone(a, { f: 510, to: 262, dur: 0.25, type: 'sawtooth', vol: 0.2 }); },
  cure: (a) => tune(a, [[N.E5, 0.07], [N.A5, 0.07], [N.E6, 0.16]], { type: 'sine', vol: 0.3 }),
  faint: (a) => { tone(a, { f: 440, to: 60, dur: 0.5, type: 'triangle', vol: 0.4 }); noise(a, { at: 0.42, dur: 0.3, vol: 0.4, f: 3500, to: 900, q: 0.4, type: 'highpass' }); },
  throw: (a) => tone(a, { f: 300, to: 900, dur: 0.28, type: 'sine', vol: 0.25 }),
  caught: (a) => tune(a, [[N.G4, 0.09], [N.C5, 0.09], [N.E5, 0.09], [N.G5, 0.09], [N.E5, 0.09], [N.G5, 0.09], [N.C6, 0.36]], { vol: 0.42 }),
  escaped: (a) => { tone(a, { f: 600, to: 200, dur: 0.22, type: 'square', vol: 0.22 }); noise(a, { dur: 0.15, vol: 0.2, f: 1500 }); },
  xp: (a) => tone(a, { f: 500, to: 1300, dur: 0.3, type: 'sine', vol: 0.2 }),
  levelup: (a) => tune(a, [[N.C5, 0.07], [N.E5, 0.07], [N.G5, 0.07], [N.C6, 0.07], [N.E6, 0.24]], { type: 'square', vol: 0.2 }),
  win: (a) => tune(a, [[N.C5, 0.1], [N.C5, 0.1], [N.C5, 0.1], [N.C5, 0.26], [N.A4 * 0.944, 0.26], [N.B4 * 0.944, 0.26], [N.C5, 0.18], [N.B4 * 0.944, 0.08], [N.C5, 0.5]], { vol: 0.36 }),
  lose: (a) => tune(a, [[N.E4, 0.2], [N.D4, 0.2], [N.C4, 0.2], [196, 0.5]], { type: 'triangle', vol: 0.36 }),
  // Évolution
  charge: (a) => tone(a, { f: 200, to: 1600, dur: 2.6, type: 'sawtooth', vol: 0.1 }),
  evolve: (a) => { noise(a, { dur: 0.5, vol: 0.4, f: 800, to: 8000 }); tune(a, [[N.C5, 0.1], [N.G5, 0.1], [N.C6, 0.1], [N.E6, 0.1], [N.G6, 0.4]], { vol: 0.4, at: 0.1 }); },
  fizzle: (a) => { tone(a, { f: 400, to: 80, dur: 0.6, type: 'sawtooth', vol: 0.25 }); noise(a, { dur: 0.5, vol: 0.2, f: 2000, to: 300 }); },
};

const lastPlayed = {};

/** Joue un bruitage (silencieux si le son est coupé ou si le navigateur n'a pas encore autorisé l'audio). */
export function sfx(name) {
  if (muted || !SOUNDS[name]) return;
  const now = performance.now();
  if (now - (lastPlayed[name] ?? -1e9) < 28) return; // jamais deux fois le même son dans la même image
  lastPlayed[name] = now;
  try { const a = ctx(); if (a) SOUNDS[name](a); } catch { /* audio indisponible : le jeu continue en silence */ }
}

/** À appeler depuis un geste de l'utilisateur : crée ou réveille le contexte audio. */
export function unlockAudio() { if (!muted) try { ctx(); } catch { /* rien */ } }

export const isMuted = () => muted;
export function onMute(fn) { muteListeners.push(fn); }
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('teilledex.muet', muted ? '1' : '0'); } catch { /* rien */ }
  for (const fn of muteListeners) fn(muted);
  return muted;
}
