import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceStep, beginStep, planMove, renderPosition, type Contact, type GridQuery, type Walker } from '../exploration/grid.ts';

/** Carte ASCII : '#' mur, 'G' passage gardé, 'W' bouteille sauvage, '.' sol. */
function grid(rows: string[]): GridQuery {
  const at = (x: number, y: number): string => rows[y]?.[x] ?? '#';
  const contact = (x: number, y: number): Contact => {
    const c = at(x, y);
    return c === '#' ? 'blocked' : c === 'G' ? 'gate' : c === 'W' ? 'trigger' : 'free';
  };
  return { contact, isFree: (x, y) => contact(x, y) === 'free' };
}

test('pas droit sur case libre', () => {
  const p = planMove(grid(['...', '...']), { x: 0, y: 0 }, 'down', { x: 1, y: 0 });
  assert.deepEqual(p, { type: 'step', dx: 1, dy: 0, facing: 'right' });
});

test('mur : on se tourne sans bouger', () => {
  assert.deepEqual(planMove(grid(['.#']), { x: 0, y: 0 }, 'down', { x: 1, y: 0 }), { type: 'none', facing: 'right' });
});

test('diagonale libre', () => {
  const p = planMove(grid(['..', '..']), { x: 0, y: 0 }, 'right', { x: 1, y: 1 });
  assert.equal(p.type, 'step');
  assert.ok(p.type === 'step' && p.dx === 1 && p.dy === 1);
});

test('pas de coin coupé : on glisse le long du mur', () => {
  const p = planMove(grid(['.#', '..']), { x: 0, y: 0 }, 'down', { x: 1, y: 1 });
  assert.deepEqual(p, { type: 'step', dx: 0, dy: 1, facing: 'down' });
});

test('passage gardé : message seulement en visant tout droit', () => {
  assert.equal(planMove(grid(['.G']), { x: 0, y: 0 }, 'right', { x: 1, y: 0 }).type, 'bump');
  const diag = planMove(grid(['.G', '..']), { x: 0, y: 0 }, 'right', { x: 1, y: 1 });
  assert.notEqual(diag.type, 'bump');
});

test('contact avec une bouteille sauvage', () => {
  const p = planMove(grid(['.W']), { x: 0, y: 0 }, 'right', { x: 1, y: 0 });
  assert.deepEqual(p, { type: 'bump', contact: 'trigger', at: { x: 1, y: 0 }, facing: 'right' });
});

test('interpolation : arrivée exacte, durée √2 en diagonale', () => {
  let w: Walker = { tile: { x: 0, y: 0 }, facing: 'down', motion: null };
  w = beginStep(w, 1, 1, 1);
  assert.deepEqual(w.tile, { x: 1, y: 1 }, 'la case logique change tout de suite (collisions)');
  const half = advanceStep(w, Math.SQRT2 / 2);
  assert.ok(!half.arrived);
  assert.ok(Math.abs(renderPosition(half.walker).x - 0.5) < 1e-9);
  const end = advanceStep(half.walker, 1);
  assert.ok(end.arrived);
  assert.equal(end.walker.motion, null);
  assert.deepEqual(renderPosition(end.walker), { x: 1, y: 1 });
});

test('un pas en cours ne peut pas être relancé', () => {
  const w = beginStep({ tile: { x: 0, y: 0 }, facing: 'down', motion: null }, 1, 0, 4);
  assert.equal(beginStep(w, 0, 1, 4), w);
});
