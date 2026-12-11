// Déplacement sur grille : collisions et décisions de pas, en coordonnées entières de tuiles.
// Le monde (cartes, PNJ, objets) répond à des questions via GridQuery ; ce module ne connaît que la géométrie.

export type Direction = 'up' | 'down' | 'left' | 'right';
export type Axis = -1 | 0 | 1;

export interface TilePos {
  readonly x: number;
  readonly y: number;
}

export interface Held {
  readonly x: Axis;
  readonly y: Axis;
}

/**
 * Ce qu'on rencontre en entrant dans une case :
 *  - free    : on peut y marcher ;
 *  - blocked : mur, eau, PNJ, objet posé… on n'y va pas ;
 *  - gate    : passage gardé (message seulement si l'on vise cette case tout droit) ;
 *  - trigger : quelque chose réagit au contact (bouteille sauvage, rayon interdit sans équipe…).
 */
export type Contact = 'free' | 'blocked' | 'gate' | 'trigger';

export interface GridQuery {
  contact(x: number, y: number): Contact;
  /** Case où l'on peut poser le pied sans rien déclencher (règle des coins en diagonale). */
  isFree(x: number, y: number): boolean;
}

export type MovePlan =
  | { readonly type: 'none'; readonly facing: Direction }
  | { readonly type: 'step'; readonly dx: Axis; readonly dy: Axis; readonly facing: Direction }
  | { readonly type: 'bump'; readonly contact: 'gate' | 'trigger'; readonly at: TilePos; readonly facing: Direction };

export const DIRECTION_VECTORS: Readonly<Record<Direction, readonly [Axis, Axis]>> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
export const OPPOSITE: Readonly<Record<Direction, Direction>> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export function directionOf(dx: Axis, dy: Axis): Direction {
  return dy < 0 ? 'up' : dy > 0 ? 'down' : dx < 0 ? 'left' : 'right';
}

export const axisOf = (neg: boolean, pos: boolean): Axis => (pos === neg ? 0 : pos ? 1 : -1);

/**
 * Décide du prochain pas. Directions combinables (gauche + haut = diagonale) ; contre un mur
 * on glisse le long ; jamais de coin coupé à travers un obstacle. Le regard reste sur la direction
 * actuelle tant qu'elle est tenue, sinon il prend l'horizontale.
 */
export function planMove(grid: GridQuery, pos: TilePos, facing: Direction, held: Held): MovePlan {
  const { x: hx, y: hy } = held;
  if (!hx && !hy) return { type: 'none', facing };
  const heldDirs: Direction[] = [];
  if (hx < 0) heldDirs.push('left');
  if (hx > 0) heldDirs.push('right');
  if (hy < 0) heldDirs.push('up');
  if (hy > 0) heldDirs.push('down');
  const look: Direction = heldDirs.includes(facing) ? facing : hx ? directionOf(hx, 0) : directionOf(0, hy);
  const vertical = look === 'up' || look === 'down';
  const tries: readonly (readonly [Axis, Axis])[] = hx && hy
    ? [[hx, hy], [vertical ? 0 : hx, vertical ? hy : 0], [hx, 0], [0, hy]]
    : [[hx, hy]];

  for (const [dx, dy] of tries) {
    const diagonal = dx !== 0 && dy !== 0;
    if (diagonal && !(grid.isFree(pos.x + dx, pos.y) && grid.isFree(pos.x, pos.y + dy))) continue;
    const at = { x: pos.x + dx, y: pos.y + dy };
    const talkative = !diagonal && tries.length === 1;
    switch (grid.contact(at.x, at.y)) {
      case 'free': return { type: 'step', dx, dy, facing: diagonal ? look : directionOf(dx, dy) };
      case 'trigger': return { type: 'bump', contact: 'trigger', at, facing: look };
      case 'gate': if (talkative) return { type: 'bump', contact: 'gate', at, facing: look }; break;
      case 'blocked': break;
    }
  }
  return { type: 'none', facing: look };
}

// ---------- Interpolation d'un pas ----------
export interface Motion {
  readonly from: TilePos;
  readonly to: TilePos;
  readonly elapsed: number;
  /** Secondes : distance (1 ou √2) / vitesse en tuiles par seconde. */
  readonly duration: number;
}

export interface Walker {
  readonly tile: TilePos;
  readonly facing: Direction;
  readonly motion: Motion | null;
}

export function beginStep(w: Walker, dx: Axis, dy: Axis, tilesPerSecond: number): Walker {
  if (w.motion) return w;
  const to = { x: w.tile.x + dx, y: w.tile.y + dy };
  return { ...w, tile: to, motion: { from: w.tile, to, elapsed: 0, duration: Math.hypot(dx, dy) / Math.max(1e-6, tilesPerSecond) } };
}

export interface StepResult {
  readonly walker: Walker;
  /** Le pas vient de se terminer pendant ce tick. */
  readonly arrived: boolean;
}

export function advanceStep(w: Walker, dt: number): StepResult {
  if (!w.motion) return { walker: w, arrived: false };
  const elapsed = w.motion.elapsed + dt;
  if (elapsed >= w.motion.duration) return { walker: { ...w, motion: null }, arrived: true };
  return { walker: { ...w, motion: { ...w.motion, elapsed } }, arrived: false };
}

/** Position affichée (en tuiles, fractionnaire pendant un pas). */
export function renderPosition(w: Walker): { readonly x: number; readonly y: number } {
  const m = w.motion;
  if (!m) return w.tile;
  const k = Math.min(1, m.elapsed / m.duration);
  return { x: m.from.x + (m.to.x - m.from.x) * k, y: m.from.y + (m.to.y - m.from.y) * k };
}
