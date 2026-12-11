import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGameStore, saveWithPosition, type SaveData } from '../store.ts';
import { DATA, creature } from './fixtures.ts';

const save: SaveData = {
  version: 1, mapId: 'bourg', pos: null, team: [creature('FAST')], box: [], items: { chariot: 1 },
  dex: {}, flags: {}, badges: [], lastHeal: null,
};

test('combat complet via le store : capture reportée dans la sauvegarde', () => {
  const store = createGameStore(DATA, save, 7);
  const { actions } = store.getState();
  actions.startBattle({ kind: 'wild', trainerName: null, foes: [creature('SLOW')], weather: null, intro: null });
  actions.skipBattlePresentation();
  assert.ok(actions.battleCommand({ type: 'throw', itemId: 'chariot' }).ok);
  while (store.getState().battle?.phase.tag === 'presenting') actions.advanceBattle();
  const r = actions.finishBattle();
  assert.deepEqual(r, { ok: true, value: 'captured' });
  const s = store.getState().save;
  assert.equal(s.team.length, 2);
  assert.equal(s.items['chariot'], 0);
  assert.equal(s.dex['SLOW'], 'captured');
  assert.equal(store.getState().battle, null);
  assert.equal(save.team.length, 1, "la sauvegarde d'origine n'est pas modifiée");
});

test('déplacement : arrivée exacte, position reportée dans la sauvegarde écrite', () => {
  const store = createGameStore(DATA, save, 1);
  const { actions } = store.getState();
  actions.placePlayer('bourg', { x: 2, y: 2 }, 'down');
  actions.step(1, 0, 4);
  assert.equal(actions.tick(0.1), false);
  assert.equal(actions.tick(0.2), true);
  assert.deepEqual(store.getState().exploration?.tile, { x: 3, y: 2 });
  assert.deepEqual(saveWithPosition(store.getState()).pos, { x: 3, y: 2 });
  assert.equal(store.getState().save.pos, null, "l'objet de sauvegarde n'est pas recréé à chaque pas");
  assert.equal(store.getState().exploration?.motion, null);
});

test('les abonnés sont notifiés à chaque changement', () => {
  const store = createGameStore(DATA, save, 1);
  let calls = 0;
  store.subscribe(() => calls++);
  store.getState().actions.placePlayer('bourg', { x: 0, y: 0 }, 'up');
  store.getState().actions.face('left');
  assert.equal(calls, 2);
});
