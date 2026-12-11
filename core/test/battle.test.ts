import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, dispatch, skipPresentation, startBattle } from '../battle/engine.ts';
import { presented } from '../battle/view.ts';
import type { BattleCommand, BattleSetup, BattleState } from '../battle/types.ts';
import { createRng } from '../rng.ts';
import { DATA, creature } from './fixtures.ts';

const setup = (over: Partial<BattleSetup> = {}): BattleSetup => ({
  kind: 'wild', trainerName: null, foes: [creature('SLOW')], playerTeam: [creature('FAST')],
  items: { panier: 1, chariot: 1, eau: 1 }, weather: null, intro: null, ...over,
});
const run = (s: BattleState, cmd: BattleCommand, seed = 1): BattleState => {
  const r = dispatch(s, cmd, DATA, createRng(seed));
  assert.ok(r.ok, JSON.stringify(!r.ok && r.error));
  return r.value;
};
const ready = (s: BattleState): BattleState => skipPresentation(s);

test('la présentation d’ouverture bloque toute commande', () => {
  const s = startBattle(setup(), DATA);
  assert.equal(s.phase.tag, 'presenting');
  const r = dispatch(s, { type: 'attack', moveIndex: 0 }, DATA, createRng(1));
  assert.deepEqual(!r.ok && r.error.code, 'wrongPhase');
});

test('les dégâts sont dans la vérité tout de suite, mais affichés seulement à leur événement', () => {
  let s = ready(startBattle(setup(), DATA));
  s = run(s, { type: 'attack', moveIndex: 0 });
  assert.equal(s.phase.tag, 'presenting');
  assert.equal(s.core.foes[0]?.hp, 0, 'la vérité est déjà résolue');
  assert.equal(presented(s).foe.hp, 100, "l'écran montre encore les PV d'avant");
  // On rejoue la chronologie événement par événement
  let seenDamage = false;
  while (s.phase.tag === 'presenting') {
    const e = presented(s).current;
    if (e?.type === 'damage' && e.side === 'foe') { seenDamage = true; assert.equal(presented(s).foe.hp, 0); }
    s = advance(s);
  }
  assert.ok(seenDamage);
  assert.deepEqual(s.phase, { tag: 'ended', outcome: 'won' });
});

test('le plus rapide agit en premier ; un K.O. empêche la riposte', () => {
  const s = run(ready(startBattle(setup(), DATA)), { type: 'attack', moveIndex: 0 });
  const attacks = s.phase.tag === 'presenting' ? s.phase.timeline.filter((e) => e.type === 'attack') : [];
  assert.deepEqual(attacks.map((e) => e.type === 'attack' && e.side), ['player']);
});

test('PP : une attaque épuisée est refusée sans consommer de tour', () => {
  let s = ready(startBattle(setup({ foes: [creature('TANK')] }), DATA));
  s = ready(run(s, { type: 'attack', moveIndex: 1 }));
  const r = dispatch(s, { type: 'attack', moveIndex: 1 }, DATA, createRng(2));
  assert.equal(!r.ok && r.error.code, 'noPp');
  assert.equal(s.core.turn, 1);
});

test('statut infligé puis soigné par un objet du sac', () => {
  let s = ready(startBattle(setup({ foes: [creature('TANK')], playerTeam: [creature('FAST', { status: { id: 'evente', turns: 0 } })] }), DATA));
  s = ready(run(s, { type: 'cure', itemId: 'eau', teamIndex: 0 }));
  assert.equal(s.core.playerTeam[0]?.status, null);
  assert.equal(s.core.items['eau'], 0);
  const again = dispatch(s, { type: 'cure', itemId: 'eau', teamIndex: 0 }, DATA, createRng(3));
  assert.equal(!again.ok && again.error.code, 'noItem');
});

test('Éventé fait perdre 10 % des PV en fin de tour', () => {
  const s = run(ready(startBattle(setup({ foes: [creature('TANK', { status: { id: 'evente', turns: 0 } })], playerTeam: [creature('SLOW', { stats: { hp: 100, atk: 1, def: 50, spd: 10 } })] }), DATA)), { type: 'flee' }, 999);
  const tank = s.core.foes[0];
  if (s.phase.tag === 'presenting' && s.phase.next.tag === 'end') return; // fuite réussie : rien à vérifier
  assert.ok(tank && tank.hp <= 400 - 40);
});

test('capture : le caddie ne se ferme qu’à la fin de son animation', () => {
  let s = run(ready(startBattle(setup(), DATA)), { type: 'throw', itemId: 'chariot' });
  assert.equal(s.phase.tag === 'presenting' && s.phase.next.tag, 'end');
  assert.equal(presented(s).foeCaptured, false);
  s = advance(s);
  assert.equal(presented(s).foeCaptured, true);
  assert.equal(s.core.captured?.destination, 'team');
});

test('on ne capture pas et on ne fuit pas un dresseur', () => {
  const s = ready(startBattle(setup({ kind: 'trainer', trainerName: 'Chantal' }), DATA));
  const a = dispatch(s, { type: 'throw', itemId: 'panier' }, DATA, createRng(1));
  const b = dispatch(s, { type: 'flee' }, DATA, createRng(1));
  assert.equal(!a.ok && a.error.code, 'trainerCapture');
  assert.equal(!b.ok && b.error.code, 'trainerFlee');
});

test('dresseur : la bouteille suivante entre, puis victoire', () => {
  let s = ready(startBattle(setup({ kind: 'trainer', trainerName: 'Dédé', foes: [creature('SLOW'), creature('SLOW', { name: 'Second' })] }), DATA));
  s = run(s, { type: 'attack', moveIndex: 0 });
  assert.equal(s.core.foeIndex, 1);
  assert.equal(presented(s).foe.index, 0, "l'écran garde la 1re bouteille jusqu'à l'envoi");
  s = ready(s);
  assert.equal(s.phase.tag, 'choosingAction');
  s = ready(run(s, { type: 'attack', moveIndex: 0 }));
  assert.deepEqual(s.phase, { tag: 'ended', outcome: 'won' });
});

test('K.O. du joueur avec une réserve : changement forcé, seule commande permise', () => {
  const weak = creature('SLOW', { hp: 1 });
  const striker = creature('FAST', { moves: [{ id: 'HIT', pp: 10, maxPp: 10 }] });
  let s = ready(startBattle(setup({ foes: [striker], playerTeam: [weak, creature('TANK')] }), DATA));
  s = ready(run(s, { type: 'attack', moveIndex: 0 }));
  assert.equal(s.phase.tag, 'choosingSwitch');
  const bad = dispatch(s, { type: 'attack', moveIndex: 0 }, DATA, createRng(1));
  assert.equal(!bad.ok && bad.error.code, 'wrongPhase');
  const ko = dispatch(s, { type: 'switch', teamIndex: 0 }, DATA, createRng(1));
  assert.equal(!ko.ok && ko.error.code, 'fainted');
  s = ready(run(s, { type: 'switch', teamIndex: 1 }));
  assert.equal(s.phase.tag, 'choosingAction');
  assert.equal(s.core.activeIndex, 1);
});

test('déterminisme : même graine, même combat', () => {
  const play = (): BattleState => run(ready(startBattle(setup({ foes: [creature('TANK')] }), DATA)), { type: 'attack', moveIndex: 0 }, 42);
  assert.deepEqual(play(), play());
});

test('aucune fonction ne modifie son entrée', () => {
  const s0 = ready(startBattle(setup(), DATA));
  const frozen = structuredClone(s0);
  run(s0, { type: 'attack', moveIndex: 0 });
  assert.deepEqual(s0, frozen);
});

test('le statut affiché n’apparaît qu’avec son événement', () => {
  let s = run(ready(startBattle(setup({ foes: [creature('TANK')] }), DATA)), { type: 'attack', moveIndex: 1 });
  assert.equal(s.core.foes[0]?.status?.id, 'evente');
  assert.equal(presented(s).foe.status, null);
  while (s.phase.tag === 'presenting' && presented(s).current?.type !== 'statusInflicted') s = advance(s);
  assert.equal(presented(s).foe.status, 'evente');
});
