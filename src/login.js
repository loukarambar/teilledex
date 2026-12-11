// Récompense de connexion : un cadeau par jour, de plus en plus beau sur 7 jours d'affilée.
// Manquer un jour fait recommencer la série au jour 1.
import { input } from './input.js';
import { W, H, glass, text, SERIF, GOLD, CREAM } from './ui.js';
import { drawItemIcon } from './menus.js';
import { DB } from './data.js';
import { sfx } from './sfx.js';
import { todayKey, rewardLabel } from './goals.js';

export const LOGIN_REWARDS = [
  [{ item: 'panier', qty: 5 }],
  [{ item: 'eau_gazeuse_soin', qty: 3 }],
  [{ item: 'super_caddie', qty: 3 }],
  [{ item: 'glace_pilee', qty: 2 }, { item: 'citron', qty: 2 }],
  [{ item: 'hyper_caddie', qty: 2 }],
  [{ item: 'grand_verre_eau', qty: 3 }],
  [{ item: 'chariot_dore', qty: 1 }, { item: 'hyper_caddie', qty: 2 }],
];

const yesterday = () => todayKey(new Date(Date.now() - 864e5));

/** Le cadeau du jour n'a pas encore été pris (et l'aventure a commencé). */
export const loginPending = (st) => st.team.length > 0 && st.login?.claimed !== todayKey();

export class LoginScreen {
  constructor(state, onClaim) {
    this.state = state;
    this.onClaim = onClaim;
    const prev = state.login;
    this.streak = prev?.claimed === yesterday() ? (prev.streak ?? 0) + 1 : 1;
    this.day = (this.streak - 1) % 7; // case du jour (0 à 6)
    this.t = 0;
    sfx('open');
  }
  update(dt) {
    this.t += dt;
    if (this.t < 0.4 || this.claimed) {
      if (this.claimed && (this.t > 1.6 || (this.t > 0.5 && input.wasPressed('ok')))) this.closed = true;
      return;
    }
    if (input.wasPressed('ok') || input.wasPressed('back')) {
      const st = this.state;
      const reward = LOGIN_REWARDS[this.day];
      for (const r of reward) st.items[r.item] = (st.items[r.item] ?? 0) + r.qty;
      st.login = { claimed: todayKey(), streak: this.streak };
      this.claimed = true; this.t = 0;
      sfx(this.day === 6 ? 'medal' : 'pickup');
      this.onClaim?.(`Jour ${this.day + 1} : ${rewardLabel(reward)}`, this.streak);
    }
  }
  draw(ctx, t) {
    ctx.fillStyle = 'rgba(10,6,10,.6)'; ctx.fillRect(0, 0, W, H);
    glass(ctx, 14, 40, W - 28, 150, 6);
    text(ctx, 'Cadeau du jour', 26, 49, GOLD, 12, 700, SERIF);
    text(ctx, this.streak > 1 ? `Série de ${this.streak} jours ! Reviens demain pour la suite.` : 'Reviens chaque jour : les cadeaux grossissent jusqu\'au 7e jour.', 26, 66, CREAM, 6.5, 600);
    const cw = 38, gap = 2.5, x0 = (W - (cw * 7 + gap * 6)) / 2;
    LOGIN_REWARDS.forEach((reward, i) => {
      const x = x0 + i * (cw + gap), y = 82;
      const past = i < this.day || (i === this.day && this.claimed);
      const today = i === this.day;
      const pulse = today && !this.claimed ? 0.5 + 0.5 * Math.sin(t / 200) : 0;
      ctx.fillStyle = today ? `rgba(217,181,106,${0.25 + pulse * 0.2})` : past ? 'rgba(90,170,100,.18)' : 'rgba(255,255,255,.05)';
      ctx.beginPath(); ctx.roundRect(x, y, cw, 74, 4); ctx.fill();
      ctx.strokeStyle = today ? '#ffd76a' : i === 6 ? 'rgba(255,214,106,.6)' : 'rgba(217,181,106,.3)';
      ctx.lineWidth = today ? 1.4 : 0.7; ctx.stroke();
      text(ctx, `Jour ${i + 1}`, x + 8, y + 4, today ? '#ffd76a' : CREAM, 6, 800);
      drawItemIcon(ctx, DB.items[reward[0].item], x + cw / 2, y + 32 + (today && !this.claimed ? Math.sin(t / 180) * 1.5 : 0), i === 6 ? 24 : 20);
      text(ctx, `×${reward[0].qty}${reward.length > 1 ? ' +' : ''}`, x + cw / 2 - 7, y + 50, CREAM, 6.2, 700);
      if (past) { ctx.fillStyle = '#5ac05a'; ctx.font = '900 13px Inter, sans-serif'; ctx.fillText('✓', x + cw - 14, y + 58); }
    });
    const msg = this.claimed ? `Reçu : ${rewardLabel(LOGIN_REWARDS[this.day])} !` : 'Entrée : récupérer le cadeau';
    text(ctx, msg, 26, 168, this.claimed ? '#9be09b' : CREAM, 7, 700);
  }
}
