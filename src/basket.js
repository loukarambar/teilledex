// Panier en osier en pixel art (16×16), dessiné par code, et animation de lancer façon capture.

const PALETTE = {
  o: '#ffffff', // contour blanc
  k: '#3b1f0e', // contour sombre
  d: '#7a4519', // osier foncé
  m: '#b8742f', // osier moyen
  l: '#e0a458', // osier clair
  h: '#f3c98a', // reflet
};

// Chaque ligne = 16 pixels. '.' = transparent.
const SPRITE = [
  '.....oooooo.....',
  '....okkkkkko....',
  '...okmllllmko...',
  '...okmo..omko...',
  '...okmo..omko...',
  '..ooklooooolkoo.',
  '.okkkkkkkkkkkkko',
  '.oklhlhlhlhlhlko',
  '.okmmmmmmmmmmmko',
  '..okdmdmdmdmdko.',
  '..okmlmlmlmlmko.',
  '..okdmdmdmdmdko.',
  '...okmlmlmlmko..',
  '...okdddddddko..',
  '....okkkkkkko...',
  '.....ooooooo....',
];

/** Dessine le panier centré en (cx, cy), taille en px logiques, rotation en radians. */
export function drawBasket(ctx, cx, cy, size = 16, angle = 0, alpha = 1) {
  const p = size / 16;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const c = PALETTE[SPRITE[y][x]];
      if (!c) continue;
      ctx.fillStyle = c;
      // +0.05 : évite les fines lignes entre pixels une fois mis à l'échelle
      ctx.fillRect((x - 8) * p, (y - 8) * p, p + 0.05, p + 0.05);
    }
  }
  ctx.restore();
}

const ease = (t) => 1 - (1 - t) ** 3;

/**
 * Animation de capture. Durées en secondes.
 * shakes : nombre de secousses (0 à 3) ; success : capture réussie ou non.
 */
export class CaptureAnimation {
  constructor({ from, to, shakes, success }) {
    this.from = from;
    this.to = to;
    this.success = success;
    this.t = 0;
    // Chronologie : lancer → absorption → chute → secousses → résultat
    this.steps = [
      ['throw', 0.7], ['absorb', 0.45], ['drop', 0.4],
      ...Array.from({ length: shakes }, () => ['shake', 0.75]),
      [success ? 'caught' : 'burst', success ? 0.9 : 0.5],
    ];
    this.total = this.steps.reduce((s, [, d]) => s + d, 0);
  }

  get done() { return this.t >= this.total; }

  update(dt) { this.t += dt; }

  /** Étape courante et progression 0..1 dans cette étape. */
  current() {
    let acc = 0;
    for (const [name, d] of this.steps) {
      if (this.t < acc + d) return { name, k: (this.t - acc) / d };
      acc += d;
    }
    const [name] = this.steps.at(-1);
    return { name, k: 1 };
  }

  /** L'ennemi doit-il être visible, et avec quelle échelle/opacité ? */
  enemyVisual() {
    const { name, k } = this.current();
    if (name === 'throw') return { scale: 1, alpha: 1, flash: 0 };
    if (name === 'absorb') return { scale: 1 - ease(k), alpha: 1 - k, flash: 1 - k };
    if (name === 'burst') return { scale: ease(k), alpha: k, flash: 1 - k };
    return null; // à l'intérieur du panier
  }

  draw(ctx) {
    const { name, k } = this.current();
    const { from, to } = this;
    const groundY = to.y + 18; // le panier retombe aux pieds de la créature
    const size = 28;

    if (name === 'throw') {
      // Trajectoire en cloche + rotation
      const e = k;
      const x = from.x + (to.x - from.x) * e;
      const y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * e) * 70;
      drawBasket(ctx, x, y, size * (1.3 - 0.3 * e), e * Math.PI * 4);
    } else if (name === 'absorb') {
      // Le panier s'ouvre en suspension, faisceau lumineux vers la créature
      drawBasket(ctx, to.x, to.y - 8 + Math.sin(k * Math.PI) * -3, size);
      ctx.save();
      ctx.globalAlpha = 0.6 * (1 - k);
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.moveTo(to.x - 4, to.y - 10);
      ctx.lineTo(to.x + 4, to.y - 10);
      ctx.lineTo(to.x + 22, to.y + 25);
      ctx.lineTo(to.x - 22, to.y + 25);
      ctx.fill();
      ctx.restore();
    } else if (name === 'drop') {
      // Chute avec petit rebond
      const bounce = k < 0.7 ? ease(k / 0.7) : 1 - Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.12;
      drawBasket(ctx, to.x, to.y - 8 + (groundY - to.y + 8) * bounce, size);
    } else if (name === 'shake') {
      // Secousse : bascule gauche/droite puis pause
      const a = k < 0.5 ? Math.sin(k * 2 * Math.PI * 2) * 0.45 : 0;
      drawShadow(ctx, to.x, groundY + 10);
      drawBasket(ctx, to.x, groundY, size, a);
    } else if (name === 'caught') {
      drawShadow(ctx, to.x, groundY + 10);
      drawBasket(ctx, to.x, groundY, size);
      // Étoiles qui jaillissent
      for (let i = 0; i < 3; i++) {
        const ang = -Math.PI / 2 + (i - 1) * 0.8;
        const r = 8 + ease(Math.min(1, k * 1.5)) * 20;
        drawStar(ctx, to.x + Math.cos(ang) * r, groundY - 6 + Math.sin(ang) * r, 1 - k * 0.6);
      }
    } else if (name === 'burst') {
      // Le panier éclate : morceaux d'osier projetés
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = '#b8742f';
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const r = ease(k) * 26;
        ctx.fillRect(to.x + Math.cos(ang) * r - 2, groundY + Math.sin(ang) * r - 2, 4, 4);
      }
      ctx.restore();
    }
  }
}

function drawShadow(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.beginPath();
  ctx.ellipse(x, y, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, x, y, alpha) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.fillStyle = '#ffe14a';
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 2 : 5;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
