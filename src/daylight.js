// Cycle jour / nuit des cartes en plein air : la lumière glisse du matin au crépuscule puis à la nuit,
// des lucioles sortent, et de petites particules d'ambiance (pollen, feuilles, poussière) flottent dans l'air.
import { W, H, glass, text, CREAM } from './ui.js';

export const DAY_LENGTH = 600; // secondes de jeu pour une journée complète
// Parts de la journée : jour, crépuscule, nuit, aube
const DUSK = 0.5, NIGHT = 0.6, DAWN = 0.9;

const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k)));
const smooth = (k) => k * k * (3 - 2 * k);
const DAY_TINT = [255, 255, 255], GOLD_TINT = [255, 196, 140], NIGHT_TINT = [92, 108, 190], DAWN_TINT = [255, 214, 196];

/** Moment de la journée pour une horloge de jeu : { name, label, night (0..1), tint [r,g,b] }. */
export function dayPhase(clock) {
  const p = (((clock ?? 0) % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH / DAY_LENGTH;
  if (p < DUSK - 0.06) return { name: 'jour', label: p < 0.12 ? 'Matin' : p < 0.3 ? 'Midi' : 'Après-midi', night: 0, tint: DAY_TINT };
  if (p < DUSK) return { name: 'jour', label: 'Fin d\'après-midi', night: 0, tint: mix(DAY_TINT, GOLD_TINT, smooth((p - (DUSK - 0.06)) / 0.06)) };
  if (p < NIGHT) { const k = smooth((p - DUSK) / (NIGHT - DUSK)); return { name: 'crepuscule', label: 'Crépuscule', night: k, tint: mix(GOLD_TINT, NIGHT_TINT, k) }; }
  if (p < DAWN) return { name: 'nuit', label: 'Nuit', night: 1, tint: NIGHT_TINT };
  const k = smooth((p - DAWN) / (1 - DAWN));
  return { name: 'aube', label: 'Aube', night: 1 - k, tint: k < 0.5 ? mix(NIGHT_TINT, DAWN_TINT, k * 2) : mix(DAWN_TINT, DAY_TINT, k * 2 - 1) };
}

/** Teinte de la lumière du moment, posée sur la carte et les personnages (avant l'interface). */
export function drawDaylight(ctx, phase, playerX, playerY) {
  const [r, g, b] = phase.tint;
  if (r === 255 && g === 255 && b === 255) return;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  if (phase.night > 0.05) {
    // Halo de lanterne autour du joueur : on y voit toujours clair
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const halo = ctx.createRadialGradient(playerX, playerY, 4, playerX, playerY, 70);
    halo.addColorStop(0, `rgba(255,224,160,${0.75 * phase.night})`);
    halo.addColorStop(1, 'rgba(255,224,160,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(playerX - 72, playerY - 72, 144, 144);
    ctx.restore();
  }
}

/** Pastille de l'heure, sous la météo. */
export function drawDayChip(ctx, phase, y = 26) {
  ctx.save();
  ctx.font = '600 6.5px Inter, sans-serif';
  const w = ctx.measureText(phase.label).width + 21;
  const x = W - w - 6;
  glass(ctx, x, y, w, 13, 3);
  const cx = x + 8, cy = y + 6.5;
  if (phase.night > 0.5) {
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(24,18,24,1)';
    ctx.beginPath(); ctx.arc(cx + 1.5, cy - 1, 2.6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = phase.name === 'jour' ? '#ffd86a' : '#ffa860';
    ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.6;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3); ctx.lineTo(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4); ctx.stroke(); }
  }
  text(ctx, phase.label, x + 15, y + 3.2, CREAM, 6.5, 600);
  ctx.restore();
}

// ---------- Particules du monde ----------
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

/**
 * Ambiance flottante, ancrée au monde (elle défile avec la caméra) et sans état : positions calculées
 * à partir du temps. kind : 'pollen' (jour, extérieur), 'lucioles' (nuit), 'poussiere' (intérieurs).
 */
export function drawAmbient(ctx, kind, t, camX, camY, strength = 1) {
  if (strength <= 0.02) return;
  const s = t / 1000;
  const n = kind === 'lucioles' ? 16 : kind === 'pollen' ? 14 : 12;
  const PW = W + 80, PH = H + 80;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const speed = kind === 'lucioles' ? 5 : kind === 'pollen' ? 7 : 2.5;
    const wx = hash(i + 1) * PW + Math.sin(s * (0.3 + hash(i + 9) * 0.4) + i) * 14 + (kind === 'pollen' ? s * speed : 0);
    const wy = hash(i + 31) * PH + Math.cos(s * (0.25 + hash(i + 17) * 0.4) + i * 2) * 10 - (kind === 'poussiere' ? s * speed : kind === 'pollen' ? Math.sin(s * 0.5 + i) * 6 : 0);
    const x = ((((wx - camX) % PW) + PW) % PW) - 40, y = ((((wy - camY) % PH) + PH) % PH) - 40;
    const tw = 0.5 + 0.5 * Math.sin(s * (1.2 + hash(i + 3) * 2) + i * 4);
    if (kind === 'lucioles') {
      const a = Math.max(0, tw * 1.4 - 0.3) * strength;
      if (a <= 0) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 5);
      g.addColorStop(0, `rgba(230,255,150,${0.55 * a})`); g.addColorStop(1, 'rgba(230,255,150,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 5, y - 5, 10, 10);
      ctx.fillStyle = `rgba(250,255,210,${a})`;
      ctx.beginPath(); ctx.arc(x, y, 0.7, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'pollen') {
      ctx.fillStyle = `rgba(255,250,215,${(0.25 + tw * 0.35) * strength})`;
      ctx.beginPath(); ctx.arc(x, y, 0.5 + hash(i + 5) * 0.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,236,200,${(0.1 + tw * 0.16) * strength})`;
      ctx.beginPath(); ctx.arc(x, y, 0.5 + hash(i + 5) * 0.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/** Petites bouffées au sol : poussière des pas, brins d'herbe, éclaboussures de glace. */
export class GroundFx {
  constructor() { this.parts = []; }
  /** kind : 'dust' | 'grass' | 'ice' | 'gold' ; x, y en pixels du monde. */
  puff(kind, x, y, n = 4) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = kind === 'grass' ? 16 + Math.random() * 18 : kind === 'gold' ? 10 + Math.random() * 22 : 6 + Math.random() * 10;
      this.parts.push({
        kind, x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 2,
        vx: Math.cos(a) * sp, vy: kind === 'dust' ? -4 - Math.random() * 6 : -Math.abs(Math.sin(a)) * sp - 8,
        life: 0, max: kind === 'gold' ? 0.7 + Math.random() * 0.5 : 0.35 + Math.random() * 0.25, r: Math.random() * Math.PI,
      });
    }
    if (this.parts.length > 160) this.parts.splice(0, this.parts.length - 160);
  }
  update(dt) {
    for (const p of this.parts) {
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind !== 'dust') p.vy += 70 * dt;
      p.vx *= 1 - 2.5 * dt;
    }
    this.parts = this.parts.filter((p) => p.life < p.max);
  }
  draw(ctx, camX, camY) {
    ctx.save();
    for (const p of this.parts) {
      const k = p.life / p.max, x = p.x - camX, y = p.y - camY;
      if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(214,196,160,${0.4 * (1 - k)})`;
        ctx.beginPath(); ctx.arc(x, y, 1 + k * 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'grass') {
        ctx.strokeStyle = `rgba(${90 + (p.r * 30 | 0)},${150 + (p.r * 20 | 0)},70,${1 - k})`;
        ctx.lineWidth = 0.8;
        const a = p.r + k * 5;
        ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 1.6, y - Math.sin(a) * 1.6); ctx.lineTo(x + Math.cos(a) * 1.6, y + Math.sin(a) * 1.6); ctx.stroke();
      } else if (p.kind === 'ice') {
        ctx.fillStyle = `rgba(225,244,255,${0.8 * (1 - k)})`;
        ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
      } else {
        const r = 1.6 * (1 - k);
        ctx.fillStyle = `rgba(255,226,130,${1 - k})`;
        ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.3, y - r * 0.3); ctx.lineTo(x + r, y); ctx.lineTo(x + r * 0.3, y + r * 0.3);
        ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.3, y + r * 0.3); ctx.lineTo(x - r, y); ctx.lineTo(x - r * 0.3, y - r * 0.3); ctx.fill();
      }
    }
    ctx.restore();
  }
}
