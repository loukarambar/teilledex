// Fin du jeu : le Temple de la Modération (l'équipe entre dans la légende), puis le générique.
// Entrée accélère ; à la fin, retour au Palais pour la suite (revanches, collection, mini-jeux).
import { input } from './input.js';
import { W, H, glass, text, SERIF, GOLD, CREAM } from './ui.js';
import { sfx } from './sfx.js';
import { playMusic, stopMusic } from './audio.js';
import { drawCreatureSprite } from './sprites.js';
import { drawCharacter } from './characters.js';
import { DB } from './data.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (k) => 1 - (1 - clamp(k)) ** 3;

const CREDITS = [
  ['TeilleDex', 'title'],
  ['Édition Comptoir', 'sub'],
  ['', 'gap'],
  ['Une aventure de Comptoir Studio', 'line'],
  ['', 'gap'],
  ['Les champions', 'head'],
  ['Chantal de la Caisse Rapide · Sommelier Édouard', 'line'],
  ['Dédé le Barman · Gourou Camomille · Gaston', 'line'],
  ['', 'gap'],
  ['L\'ancien Conseil des 4 Grammes', 'head'],
  ['Baronne Bulles · Commandeur Tourbe', 'line'],
  ['Madame Anisette · Président Grand Cru', 'line'],
  ['', 'gap'],
  ['Avec', 'head'],
  ['Professeur Alambic · Kévin Sans-Glaçon · Mamie Lou', 'line'],
  ['la Team Tisane (qui boit de l\'eau tiède)', 'line'],
  ['et 62 bouteilles et cocktails', 'line'],
  ['', 'gap'],
  ['Modèles 3D', 'head'],
  ['Blender', 'line'],
  ['Musique de l\'introduction', 'head'],
  ['« Bouteille en l\'air »', 'line'],
  ['', 'gap'],
  ['Le vrai art du comptoir', 'head'],
  ['c\'est de savoir s\'arrêter.', 'line'],
  ['On déguste, on ne s\'enivre pas.', 'line'],
  ['On ne conduit jamais après avoir bu.', 'line'],
  ['', 'gap'],
  ['L\'abus d\'alcool est dangereux pour la santé.', 'small'],
  ['À consommer avec modération.', 'small'],
  ['', 'gap'],
  ['Merci d\'avoir joué !', 'title2'],
];

const CREDITS_HEIGHT = CREDITS.reduce((n, [, k]) => n + (k === 'gap' ? 12 : ({ title: 22, title2: 14, sub: 9, head: 7, line: 7, small: 6 }[k] + 6)), 0);

export class EndingScene {
  constructor(game, onDone) {
    this.game = game; this.onDone = onDone;
    this.t = 0; this.phase = 'temple'; this.shown = 0;
    const st = game.state;
    this.team = st.team.slice(0, 6);
    this.name = st.playerName ?? 'Champion';
    playMusic('intro', { restart: true });
    sfx('medal');
  }
  update(dt) {
    const fast = input.isHeld('ok') ? 3 : 1;
    this.t += dt * fast;
    if (this.phase === 'temple') {
      const n = Math.min(this.team.length, Math.floor((this.t - 2.5) / 1.1) + 1);
      if (n > this.shown && this.t > 2.5) { this.shown = n; sfx('caught'); }
      if (this.t > 2.5 + this.team.length * 1.1 + 4) { this.phase = 'credits'; this.t = 0; }
      return;
    }
    if (this.phase === 'credits' && this.t > (CREDITS_HEIGHT + H * 0.6) / 22) { this.phase = 'end'; this.t = 0; }
    if (this.phase === 'end' && this.t > 1.5 && input.wasPressed('ok')) { stopMusic(); sfx('open'); this.onDone(); }
  }
  draw(ctx, t) {
    // Le Temple : colonnes de marbre, lumière dorée qui descend
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a1e14'); g.addColorStop(1, '#0e0a08');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const beam = ctx.createRadialGradient(W / 2, -20, 10, W / 2, -20, 260);
    beam.addColorStop(0, 'rgba(255,220,150,.35)'); beam.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = beam; ctx.fillRect(0, 0, W, H);
    for (const x of [18, 58, 262, 302]) {
      const cg = ctx.createLinearGradient(x - 8, 0, x + 8, 0);
      cg.addColorStop(0, '#8a7a68'); cg.addColorStop(0.5, '#e8dcc8'); cg.addColorStop(1, '#7a6a58');
      ctx.fillStyle = cg; ctx.fillRect(x - 8, 20, 16, 200);
      ctx.fillStyle = '#d8c8b0'; ctx.fillRect(x - 11, 16, 22, 6); ctx.fillRect(x - 11, 216, 22, 6);
    }
    // Étincelles qui tombent
    for (let i = 0; i < 30; i++) {
      const x = (i * 97 + Math.sin(t / 900 + i) * 10) % W, y = ((t / 30 + i * 53) % (H + 20)) - 10;
      ctx.fillStyle = `rgba(255,230,160,${0.3 + 0.3 * Math.sin(t / 300 + i)})`; ctx.fillRect(x, y, 1.2, 1.2);
    }
    if (this.phase === 'temple') this.drawTemple(ctx, t);
    else this.drawCredits(ctx, t);
  }
  drawTemple(ctx, t) {
    const a = ease(this.t / 1.5);
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.font = `800 15px ${SERIF}`; ctx.fillStyle = GOLD; ctx.fillText('Temple de la Modération', W / 2, 32);
    ctx.font = '600 7px Inter, sans-serif'; ctx.fillStyle = CREAM;
    ctx.fillText(`${this.name} et son équipe entrent dans la légende !`, W / 2, 46);
    ctx.restore();
    // Le joueur, au centre, sous la lumière
    ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 112); ctx.scale(3, 3); drawCharacter(ctx, -8, -15, 'player', 'down', 0, t, 0); ctx.restore();
    // L'équipe, une bouteille après l'autre, sur des socles dorés
    this.team.slice(0, this.shown).forEach((c, i) => {
      const x = 58 + i * 41, k = ease((this.t - 2.5 - i * 1.1) / 0.6);
      ctx.fillStyle = 'rgba(217,181,106,.35)'; ctx.beginPath(); ctx.ellipse(x, 186, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
      drawCreatureSprite(ctx, c.speciesId, x, 184 - (1 - k) * 30, 42 * k);
      ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'center';
      ctx.font = '700 5.2px Inter, sans-serif'; ctx.fillStyle = c.millesime ? '#ffd76a' : CREAM;
      const nm = `${c.millesime ? '★ ' : ''}${c.name}`;
      ctx.fillText(nm.length > 13 ? `${nm.slice(0, 12)}…` : nm, x, 196); // noms courts : les six tiennent côte à côte
      ctx.font = '600 5px Inter, sans-serif'; ctx.fillStyle = 'rgba(243,234,216,.6)'; ctx.fillText(`Niv. ${c.level}`, x, 203);
      ctx.restore();
    });
    if (this.t > 2.5 + this.team.length * 1.1 + 0.5) {
      const st = this.game.state;
      const total = Object.keys(DB.bottles).length + Object.keys(DB.cocktails).length;
      const dex = Object.values(st.dex ?? {}).filter((v) => v === 'captured').length;
      const mins = Math.floor((st.clock ?? 0) / 60);
      glass(ctx, W / 2 - 100, 212, 200, 18, 4);
      ctx.save(); ctx.textAlign = 'center'; ctx.font = '600 6.2px Inter, sans-serif'; ctx.fillStyle = CREAM;
      ctx.fillText(`Temps de jeu ${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')} · TeilleDex ${dex}/${total} · Badges ${st.badges.length}`, W / 2, 223);
      ctx.restore();
    }
  }
  drawCredits(ctx, t) {
    ctx.fillStyle = 'rgba(10,6,4,.55)'; ctx.fillRect(0, 0, W, H);
    if (this.phase === 'end') {
      ctx.save(); ctx.textAlign = 'center';
      ctx.font = `800 20px ${SERIF}`; ctx.fillStyle = GOLD; ctx.fillText('Fin', W / 2, 110);
      ctx.font = '600 7px Inter, sans-serif'; ctx.fillStyle = CREAM;
      ctx.fillText('L\'aventure continue : revanches, collection, millésimes, mini-jeux...', W / 2, 130);
      if (this.t > 1.5 && Math.floor(t / 450) % 2 === 0) { ctx.fillStyle = '#ffe9b8'; ctx.fillText('Appuie sur Entrée', W / 2, 160); }
      ctx.restore();
      return;
    }
    // Générique qui défile vers le haut
    let y = H + 10 - this.t * 22;
    ctx.save(); ctx.textAlign = 'center';
    for (const [str, kind] of CREDITS) {
      const size = { title: 22, title2: 14, sub: 9, head: 7, line: 7, small: 6, gap: 0 }[kind];
      const h = kind === 'gap' ? 12 : size + 6;
      if (y > -30 && y < H + 30 && str) {
        ctx.font = `${kind === 'line' || kind === 'small' ? 500 : 800} ${size}px ${kind.startsWith('title') || kind === 'sub' ? SERIF : 'Inter, sans-serif'}`;
        ctx.fillStyle = kind === 'head' ? GOLD : kind === 'small' ? 'rgba(243,234,216,.6)' : kind.startsWith('title') ? '#f6e2b0' : CREAM;
        ctx.fillText(str, W / 2, y);
      }
      y += h;
    }
    ctx.restore();
    text(ctx, 'Maintiens Entrée pour accélérer', W - 92, H - 11, 'rgba(243,234,216,.35)', 5.5, 500);
  }
}
