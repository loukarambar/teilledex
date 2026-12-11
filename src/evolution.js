// Scène d'évolution : la bouteille réagit au Shaker, sa silhouette hésite entre l'ancienne et la nouvelle
// forme de plus en plus vite, puis éclair blanc et révélation du cocktail (ou ratage, le mélange déborde).
// On peut interrompre (Échap) tant que la transformation n'est pas lancée : rien n'est alors consommé.
import { DB } from './data.js';
import { input } from './input.js';
import { W, H, text, dialogBox, SERIF, GOLD, CREAM } from './ui.js';
import { drawCreatureSprite, liquidColor } from './sprites.js';
import { drawItemArt } from './itemart.js';
import { shake } from './shaker.js';
import { save } from './state.js';
import { sfx } from './sfx.js';
import { bump } from './goals.js';

const INTRO = 1.4;     // la bouteille réagit
const MORPH = 4.6;     // fin de l'alternance des silhouettes : le Shaker tranche
const CANCEL_UNTIL = MORPH - 0.6;
const REVEAL = 0.6;    // durée de l'éclair blanc

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => 1 - (1 - t) ** 3;

export class EvolutionScreen {
  /** onDone(result) : appelé à la fermeture ({ success, cancelled, chance }). */
  constructor(state, creature, recipe, onDone = null) {
    this.state = state;
    this.creature = creature;
    this.recipe = recipe;
    this.onDone = onDone;
    this.before = { id: creature.speciesId, name: creature.name };
    this.after = recipe.cocktail;
    this.t = 0;
    this.last = null;
    this.result = null; // { success, chance, consumedFusion } une fois le Shaker secoué
    this.cancelled = false;
    this.particles = [];
    this.colorA = liquidColor(this.before.id);
    this.colorB = liquidColor(this.after.id);
  }

  update(dt) {
    // Les écrans du menu Équipe n'ont pas de dt : on mesure le temps nous-mêmes
    const now = performance.now();
    if (dt == null) dt = this.last == null ? 1 / 60 : Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    const t = this.t;
    if (!this.charged && !this.cancelled && t >= INTRO) { this.charged = true; sfx('charge'); }

    if (this.cancelled || this.result) {
      if (t > this.endAt && (input.wasPressed('ok') || input.wasPressed('back'))) this.close();
    } else if (t < CANCEL_UNTIL && t > 0.4 && input.wasPressed('back')) {
      this.cancelled = true; this.endAt = t + 0.6;
    } else if (t >= MORPH) {
      this.result = shake(this.state, this.creature, this.recipe);
      if (this.result.success) bump(this.state, 'evolutions');
      sfx(this.result.success ? 'evolve' : 'fizzle');
      save(this.state);
      this.resultAt = t;
      this.endAt = t + (this.result.success ? 2.2 : 1.6);
      this.burst(this.result.success);
    }
    this.spawn(dt);
    for (const p of this.particles) {
      p.life -= dt;
      p.vx *= 1 - p.drag * dt; p.vy = p.vy * (1 - p.drag * dt) + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.pull) { p.x += (160 - p.x) * dt * p.pull; p.y += (120 - p.y) * dt * p.pull; }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  close() {
    this.closed = true;
    this.onDone?.({ success: !!this.result?.success, cancelled: this.cancelled, chance: this.result?.chance ?? this.recipe.chance });
  }

  /** Étincelles aspirées vers la bouteille pendant la transformation. */
  spawn(dt) {
    if (this.result || this.cancelled || this.t < INTRO * 0.6) return;
    const k = clamp01((this.t - INTRO) / (MORPH - INTRO));
    this.acc = (this.acc ?? 0) + dt * (14 + k * 50);
    while (this.acc > 1) {
      this.acc--;
      const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 60;
      const x = 160 + Math.cos(a) * r, y = 120 + Math.sin(a) * r * 0.75;
      // Trajectoire en spirale vers le centre
      this.particles.push({
        x, y, vx: -Math.sin(a) * 60, vy: Math.cos(a) * 45, drag: 1.5, g: 0, pull: 1.8 + k * 2,
        life: 0.9, max: 0.9, r: 0.8 + Math.random() * 1.2, color: Math.random() < 0.5 ? this.colorB : '#fff4d0', kind: 'spark',
      });
    }
  }

  /** Explosion finale : étoiles et bulles (réussite) ou gouttes qui retombent (raté). */
  burst(success) {
    for (let i = 0; i < (success ? 70 : 40); i++) {
      const a = Math.random() * Math.PI * 2, s = success ? 60 + Math.random() * 160 : 40 + Math.random() * 90;
      this.particles.push({
        x: 160, y: success ? 112 : 100, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (success ? 20 : 60),
        drag: success ? 1.6 : 0.6, g: success ? 30 : 260, pull: 0,
        life: 1 + Math.random() * 0.9, max: 1.9, r: success ? 1 + Math.random() * 1.8 : 1.2 + Math.random() * 1.4,
        color: success ? (i % 3 ? this.colorB : '#fff1b8') : this.colorA, kind: success ? (i % 4 ? 'star' : 'bubble') : 'drop',
      });
    }
  }

  draw(ctx) {
    const t = this.t;
    const fadeIn = clamp01(t / 0.5);
    // Fond : salle sombre, halo chaud et rayons qui tournent
    ctx.save();
    ctx.globalAlpha = fadeIn;
    const bg = ctx.createRadialGradient(160, 115, 10, 160, 115, 230);
    bg.addColorStop(0, '#3a2a2e'); bg.addColorStop(0.55, '#1c1418'); bg.addColorStop(1, '#0b0709');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const k = clamp01((t - INTRO) / (MORPH - INTRO));
    const done = this.result?.success;
    ctx.save();
    ctx.translate(160, 112);
    ctx.globalCompositeOperation = 'lighter';
    const rays = 12;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + t * (0.15 + k * 0.5);
      ctx.fillStyle = `rgba(255,220,150,${0.035 + k * 0.05 + (done ? 0.05 : 0)})`;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 260, a, a + 0.12); ctx.closePath(); ctx.fill();
    }
    const glowR = 40 + k * 40 + Math.sin(t * 6) * 4 + (done ? 20 : 0);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, glowR);
    glow.addColorStop(0, `rgba(255,236,190,${0.25 + k * 0.4})`); glow.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = glow; ctx.fillRect(-glowR, -glowR, glowR * 2, glowR * 2);
    ctx.restore();
    // Socle
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.beginPath(); ctx.ellipse(160, 160, 34, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(217,181,106,${0.35 + k * 0.4})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(160, 160, 40 + Math.sin(t * 3) * 2, 9, 0, 0, Math.PI * 2); ctx.stroke();

    this.drawCreature(ctx, t, k);
    this.drawParticles(ctx);

    // Éclair blanc au moment de la transformation
    if (this.result?.success) {
      const e = t - this.resultAt;
      const a = e < 0.12 ? e / 0.12 : 1 - clamp01((e - 0.12) / (REVEAL));
      if (a > 0) { ctx.fillStyle = `rgba(255,252,240,${a})`; ctx.fillRect(0, 0, W, H); }
    }
    // Petit shaker qui s'agite dans le coin pendant la réaction
    if (!this.result && !this.cancelled) {
      ctx.save();
      ctx.translate(284, 40);
      ctx.rotate(Math.sin(t * (10 + k * 30)) * (0.15 + k * 0.35));
      drawItemArt(ctx, this.recipe.shaker ?? DB.items.shaker_base, 0, 0, 30);
      ctx.restore();
      text(ctx, `${Math.round(this.recipe.chance * 100)} %`, 274, 60, GOLD, 7, 700);
    }
    ctx.restore();

    // Titre et message
    text(ctx, 'Évolution', 12, 10, GOLD, 10, 700, SERIF);
    dialogBox(ctx, this.message());
  }

  message() {
    const t = this.t, c = this.before.name, r = this.result;
    if (this.cancelled) return `${c} a arrêté de réagir. Rien n'a été consommé.`;
    if (!r) {
      if (t < INTRO) return `Quoi ? ${c} réagit au Shaker !`;
      return `${c} se transforme... (Échap : interrompre)`;
    }
    if (r.success) {
      if (t - this.resultAt < REVEAL + 0.2) return '...';
      return `Félicitations ! ${c} devient ${this.after.name} !${r.consumedFusion ? ` (${r.consumedFusion} a servi à la fusion)` : ''}`;
    }
    return `Raté ! Le mélange déborde du Shaker... (${Math.round(r.chance * 100)} % de réussite, ingrédients perdus)`;
  }

  /** Silhouettes : l'ancienne et la nouvelle forme alternent de plus en plus vite. */
  drawCreature(ctx, t, k) {
    const r = this.result;
    const base = 158, h = 96;
    const bob = Math.sin(t * 2.2) * 1.5;
    ctx.save();
    if (this.cancelled || (r && !r.success)) {
      // Retour à la forme d'origine (le raté la fait trembler)
      const e = r ? t - this.resultAt : 1;
      const wob = r ? Math.sin(e * 30) * Math.max(0, 1 - e * 1.5) * 0.12 : 0;
      ctx.translate(160, base + bob); ctx.rotate(wob);
      drawCreatureSprite(ctx, this.before.id, 0, 0, h);
      ctx.restore();
      return;
    }
    if (r?.success) {
      const e = t - this.resultAt;
      const s = 0.85 + 0.15 * ease(clamp01(e / 0.5));
      ctx.translate(160, base + bob - Math.max(0, Math.sin(clamp01(e / 0.7) * Math.PI)) * 6);
      ctx.scale(s, s);
      drawCreatureSprite(ctx, this.after.id, 0, 0, h);
      ctx.restore();
      return;
    }
    // Pendant la réaction : la bouteille luit, puis hésite entre les deux formes
    const intro = clamp01(t / INTRO);
    const freq = 1.5 + k * k * 14; // alternances par seconde
    const showNew = k > 0 && Math.sin(t * Math.PI * freq) > 0;
    const pulse = 0.85 + Math.sin(t * Math.PI * freq) * 0.08 * k;
    ctx.translate(160, base + bob);
    ctx.scale(pulse, 1 / pulse);
    const id = showNew ? this.after.id : this.before.id;
    // Couleur d'origine qui s'efface vers une silhouette de lumière
    const white = clamp01(intro * 0.6 + k * 0.6);
    if (white < 1) drawCreatureSprite(ctx, id, 0, 0, h);
    if (white > 0) {
      ctx.globalAlpha = white;
      ctx.filter = 'brightness(0) invert(1)';
      drawCreatureSprite(ctx, id, 0, 0, h);
      ctx.filter = 'none';
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    ctx.save();
    for (const p of this.particles) {
      const a = clamp01(p.life / p.max) ** 0.7;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.kind === 'star') {
        const r = p.r * 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + r * 0.3, p.y - r * 0.3); ctx.lineTo(p.x + r, p.y); ctx.lineTo(p.x + r * 0.3, p.y + r * 0.3);
        ctx.lineTo(p.x, p.y + r); ctx.lineTo(p.x - r * 0.3, p.y + r * 0.3); ctx.lineTo(p.x - r, p.y); ctx.lineTo(p.x - r * 0.3, p.y - r * 0.3);
        ctx.closePath(); ctx.fill();
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 0.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.6, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'drop') {
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 1.5, Math.atan2(p.vy, p.vx) + Math.PI / 2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  }
}

export { CREAM };
