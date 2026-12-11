// Moteur de combat : machine à états finis pure.
//   choosingAction ──commande──▶ presenting ──advance()…──▶ choosingAction | choosingSwitch | ended
//   choosingSwitch ──switch────▶ presenting
// `dispatch` et `advance` ne modifient jamais leur argument et renvoient un nouvel état.

import { classifyAttack } from '../attackKind.ts';
import { speciesOf, type GameData, type ItemId } from '../data.ts';
import { gainXp, isKO, spendPp, withHp, withStatus, xpReward, MAX_LEVEL, type CreatureState, type MoveSlot } from '../creature.ts';
import { captureChance, computeDamage, fleeChance, playerActsFirst, statusFromEffect } from '../rules.ts';
import { pick, randInt, type Rng } from '../rng.ts';
import {
  err, ok,
  type BattleCommand, type BattleCore, type BattleError, type BattleEvent, type BattleOutcome, type BattleSetup,
  type BattleState, type Continuation, type Result, type Side, type Snapshot,
} from './types.ts';

// ---------- Brouillon de tour ----------
// Copie locale et mutable de la vérité, le temps de résoudre une commande. Elle ne fuit jamais :
// on n'en sort qu'un BattleCore figé et une chronologie.
class Draft {
  team: CreatureState[];
  active: number;
  foes: CreatureState[];
  foeIndex: number;
  items: Record<ItemId, number>;
  participants: Set<number>;
  seen: Set<string>;
  captured: BattleCore['captured'];
  turn: number;
  readonly events: BattleEvent[] = [];
  readonly snapshot: Snapshot;
  readonly base: BattleCore;
  readonly data: GameData;
  readonly rng: Rng;

  constructor(core: BattleCore, data: GameData, rng: Rng) {
    this.base = core;
    this.data = data;
    this.rng = rng;
    this.team = [...core.playerTeam];
    this.active = core.activeIndex;
    this.foes = [...core.foes];
    this.foeIndex = core.foeIndex;
    this.items = { ...core.items };
    this.participants = new Set(core.participants);
    this.seen = new Set(core.seen);
    this.captured = core.captured;
    this.turn = core.turn;
    const me = this.get('player'), foe = this.get('foe');
    this.snapshot = {
      playerIndex: core.activeIndex, foeIndex: core.foeIndex, playerHp: me.hp, foeHp: foe.hp,
      playerStatus: me.status?.id ?? null, foeStatus: foe.status?.id ?? null, playerLevel: me.level,
    };
  }

  get(side: Side): CreatureState {
    const c = side === 'player' ? this.team[this.active] : this.foes[this.foeIndex];
    if (!c) throw new Error(`Combat incohérent : aucune créature côté ${side}`);
    return c;
  }
  set(side: Side, c: CreatureState): void {
    if (side === 'player') this.team[this.active] = c; else this.foes[this.foeIndex] = c;
  }
  who(side: Side): string {
    const name = this.get(side).name;
    return side === 'foe' ? `${name} ennemi` : name;
  }
  push(e: BattleEvent): void { this.events.push(e); }
  /** Entrée en scène de la créature active d'un côté. */
  sendOut(side: Side, text: string): void {
    const c = this.get(side);
    this.push({ type: 'sendOut', side, index: side === 'player' ? this.active : this.foeIndex, hp: c.hp, status: c.status?.id ?? null, level: c.level, text });
  }
  say(text: string): void { this.push({ type: 'message', text }); }

  /** Applique les dégâts tout de suite (vérité) et les annonce dans la chronologie. */
  hit(side: Side, amount: number, text: string, effectiveness: Extract<BattleEvent, { type: 'damage' }>['effectiveness']): void {
    const c = withHp(this.get(side), this.get(side).hp - amount);
    this.set(side, c);
    this.push({ type: 'damage', side, amount, hpAfter: c.hp, effectiveness, text });
  }

  freeze(): BattleCore {
    return {
      kind: this.base.kind, trainerName: this.base.trainerName, weather: this.base.weather,
      playerTeam: this.team, activeIndex: this.active, foes: this.foes, foeIndex: this.foeIndex,
      items: this.items, participants: [...this.participants], seen: [...this.seen], captured: this.captured, turn: this.turn,
    };
  }

  present(next: Continuation): BattleState {
    const core = this.freeze();
    if (!this.events.length) return { core, phase: settle(next) };
    return { core, phase: { tag: 'presenting', timeline: this.events, cursor: 0, snapshot: this.snapshot, next } };
  }
}

function settle(next: Continuation): BattleState['phase'] {
  switch (next.tag) {
    case 'action': return { tag: 'choosingAction' };
    case 'forcedSwitch': return { tag: 'choosingSwitch' };
    case 'end': return { tag: 'ended', outcome: next.outcome };
  }
}

// ---------- Démarrage ----------
export function startBattle(setup: BattleSetup, data: GameData): BattleState {
  const first = setup.foes[0];
  if (!first) throw new Error('Combat sans adversaire');
  const active = setup.playerTeam.findIndex((c) => !isKO(c));
  if (active < 0) throw new Error('Combat sans bouteille en état de se battre');
  const core: BattleCore = {
    kind: setup.kind, trainerName: setup.trainerName, weather: setup.weather,
    playerTeam: setup.playerTeam, activeIndex: active, foes: setup.foes, foeIndex: 0,
    items: setup.items, participants: [active], seen: [first.speciesId], captured: null, turn: 0,
  };
  const d = new Draft(core, data, { next: () => 0, seed: 0 });
  const me = d.get('player');
  if (setup.kind === 'trainer' && setup.trainerName) {
    d.say(`${setup.trainerName} te défie !`);
    d.sendOut('foe', `${setup.trainerName} envoie ${first.name} !`);
  } else {
    d.sendOut('foe', setup.intro ?? `Un ${first.name} sauvage apparaît !`);
  }
  d.sendOut('player', `En avant, ${me.name} !`);
  if (setup.weather?.message) d.say(setup.weather.message);
  return d.present({ tag: 'action' });
}

// ---------- Avancée de la chronologie ----------
/** Le rendu a fini de jouer l'événement courant. Sans effet hors de la phase de présentation. */
export function advance(state: BattleState): BattleState {
  const p = state.phase;
  if (p.tag !== 'presenting') return state;
  if (p.cursor + 1 < p.timeline.length) return { ...state, phase: { ...p, cursor: p.cursor + 1 } };
  return { ...state, phase: settle(p.next) };
}

/** Saute toute la chronologie (avance rapide, tests). */
export function skipPresentation(state: BattleState): BattleState {
  return state.phase.tag === 'presenting' ? { ...state, phase: settle(state.phase.next) } : state;
}

// ---------- Commandes ----------
export function dispatch(state: BattleState, cmd: BattleCommand, data: GameData, rng: Rng): Result<BattleState, BattleError> {
  const { core, phase } = state;

  if (phase.tag === 'choosingSwitch') {
    if (cmd.type !== 'switch') return err({ code: 'wrongPhase', phase: phase.tag, command: cmd.type });
    const v = validateSwitch(core, cmd.teamIndex);
    if (v) return err(v);
    const d = new Draft(core, data, rng);
    d.active = cmd.teamIndex;
    d.participants.add(cmd.teamIndex);
    d.sendOut('player', `En avant, ${d.get('player').name} !`);
    return ok(d.present({ tag: 'action' }));
  }
  if (phase.tag !== 'choosingAction') return err({ code: 'wrongPhase', phase: phase.tag, command: cmd.type });

  // Validation complète avant toute résolution : une commande refusée ne consomme rien.
  switch (cmd.type) {
    case 'attack': {
      const mv = core.playerTeam[core.activeIndex]?.moves[cmd.moveIndex];
      if (!mv) return err({ code: 'invalidMove', moveIndex: cmd.moveIndex });
      if (mv.pp <= 0) return err({ code: 'noPp', moveIndex: cmd.moveIndex });
      break;
    }
    case 'switch': {
      const v = validateSwitch(core, cmd.teamIndex);
      if (v) return err(v);
      break;
    }
    case 'throw': {
      if (core.kind === 'trainer') return err({ code: 'trainerCapture' });
      if ((core.items[cmd.itemId] ?? 0) <= 0) return err({ code: 'noItem', itemId: cmd.itemId });
      if (data.items[cmd.itemId]?.category !== 'caddie') return err({ code: 'notCaddie', itemId: cmd.itemId });
      break;
    }
    case 'cure': {
      if ((core.items[cmd.itemId] ?? 0) <= 0) return err({ code: 'noItem', itemId: cmd.itemId });
      const c = core.playerTeam[cmd.teamIndex];
      if (!c) return err({ code: 'invalidTeamIndex', teamIndex: cmd.teamIndex });
      if (!c.status || !data.items[cmd.itemId]?.cures.includes(c.status.id)) return err({ code: 'noEffect', itemId: cmd.itemId, teamIndex: cmd.teamIndex });
      break;
    }
    case 'flee':
      if (core.kind === 'trainer') return err({ code: 'trainerFlee' });
      break;
  }
  return ok(resolveTurn(new Draft(core, data, rng), cmd));
}

function validateSwitch(core: BattleCore, i: number): BattleError | null {
  const c = core.playerTeam[i];
  if (!c) return { code: 'invalidTeamIndex', teamIndex: i };
  if (isKO(c)) return { code: 'fainted', teamIndex: i };
  if (i === core.activeIndex) return { code: 'alreadyActive', teamIndex: i };
  return null;
}

// ---------- Résolution d'un tour ----------
function resolveTurn(d: Draft, cmd: BattleCommand): BattleState {
  d.turn++;
  d.participants.add(d.active);
  const foeMoveIndex = pickFoeMove(d);

  switch (cmd.type) {
    case 'flee':
      if (d.rng.next() < fleeChance(d.data, d.get('player'), d.get('foe'))) {
        d.say('Tu prends la fuite !');
        return d.present({ tag: 'end', outcome: 'fled' });
      }
      d.say('Impossible de fuir !');
      break;
    case 'switch': {
      d.active = cmd.teamIndex;
      d.participants.add(cmd.teamIndex);
      d.sendOut('player', `Reviens ! En avant, ${d.get('player').name} !`);
      break;
    }
    case 'cure': {
      const c = d.team[cmd.teamIndex];
      const item = d.data.items[cmd.itemId];
      if (c?.status && item) {
        const statusId = c.status.id;
        d.items[cmd.itemId] = (d.items[cmd.itemId] ?? 0) - 1;
        d.team[cmd.teamIndex] = withStatus(c, null);
        d.push({ type: 'statusCured', side: 'player', teamIndex: cmd.teamIndex, statusId, itemId: cmd.itemId, text: `Tu utilises ${item.name} : ${c.name} n'est plus ${d.data.statuses[statusId].name} !` });
      }
      break;
    }
    case 'throw': {
      const outcome = throwCaddie(d, cmd.itemId);
      if (outcome) return d.present({ tag: 'end', outcome });
      break;
    }
    case 'attack':
      break;
  }

  type Action = readonly [Side, number | null];
  const order: readonly Action[] = cmd.type === 'attack'
    ? (playerActsFirst(d.data, d.get('player'), d.get('foe'))
      ? [['player', cmd.moveIndex], ['foe', foeMoveIndex]]
      : [['foe', foeMoveIndex], ['player', cmd.moveIndex]])
    : [['foe', foeMoveIndex]];

  for (const [side, moveIndex] of order) {
    if (isKO(d.get('player')) || isKO(d.get('foe'))) continue;
    useMove(d, side, moveIndex);
  }
  for (const side of ['player', 'foe'] as const) if (!isKO(d.get(side))) endOfTurnStatus(d, side);
  return d.present(checkEnd(d));
}

function pickFoeMove(d: Draft): number | null {
  const usable = d.get('foe').moves.map((m, i) => [m, i] as const).filter(([m]) => m.pp > 0);
  return pick(d.rng, usable)?.[1] ?? null;
}

function useMove(d: Draft, side: Side, moveIndex: number | null): void {
  const target: Side = side === 'player' ? 'foe' : 'player';
  const who = d.who(side);
  const slot: MoveSlot | undefined = moveIndex === null ? undefined : d.get(side).moves[moveIndex];
  if (moveIndex === null || !slot) return d.say(`${who} n'a plus d'attaque !`);

  // Statuts qui empêchent d'agir
  const st = d.get(side).status;
  if (st?.id === 'coma_digestif') {
    const turns = st.turns - 1;
    if (turns > 0) {
      d.set(side, withStatus(d.get(side), { ...st, turns }));
      return d.say(`${who} est en Coma Digestif...`);
    }
    d.set(side, withStatus(d.get(side), null));
    d.push({ type: 'statusEnded', side, statusId: st.id, text: `${who} se réveille !` });
  }
  const { statuses } = d.data;
  if (st?.id === 'cerveau_gele' && d.rng.next() < (statuses.cerveau_gele.mechanics.skipTurnChance ?? 0)) {
    return d.say(`${who} a le Cerveau Gelé et ne bouge pas !`);
  }
  if (st?.id === 'langue_pateuse' && d.rng.next() < (statuses.langue_pateuse.mechanics.selfHitChance ?? 0)) {
    return d.hit(side, Math.max(1, Math.round(d.get(side).maxHp * 0.08)), `${who} s'emmêle la langue et se blesse !`, 'self');
  }

  const atk = d.data.attacks[slot.id];
  if (!atk) return d.say(`${who} hésite...`);
  d.set(side, spendPp(d.get(side), moveIndex));
  const kind = classifyAttack(atk);
  const missed = atk.accuracy !== null && d.rng.next() > atk.accuracy;
  d.push({ type: 'attack', side, attackId: atk.id, kind, missed, text: `${who} utilise ${atk.name} !` });
  if (missed) return d.say('Mais ça rate !');

  if (atk.category === 'strike' && atk.power) {
    const sky = d.base.weather?.damage[kind] ?? 1;
    const roll = computeDamage(d.data, d.get(side), d.get(target), atk, sky, d.rng);
    const label = roll.effectiveness === 'super' ? "C'est super efficace !" : roll.effectiveness === 'weak' ? "Ce n'est pas très efficace..." : `${roll.damage} de dégâts.`;
    d.hit(target, roll.damage, label, roll.effectiveness);
  } else if (atk.effect) {
    d.say(atk.effect); // effets de statut en texte libre : à coder au cas par cas
  }

  const inflict = statusFromEffect(d.data, atk);
  const def = d.get(target);
  if (inflict && !def.status && !isKO(def) && d.rng.next() < inflict.chance) {
    const s = d.data.statuses[inflict.statusId];
    const { sleepTurnsMin: min, sleepTurnsMax: max } = s.mechanics;
    const turns = min !== undefined ? randInt(d.rng, min, max ?? min) : 0;
    d.set(target, withStatus(def, { id: s.id, turns }));
    d.push({ type: 'statusInflicted', side: target, statusId: s.id, text: `${d.who(target)} subit ${s.name} !` });
  }
}

function endOfTurnStatus(d: Draft, side: Side): void {
  const c = d.get(side);
  const s = c.status;
  if (!s) return;
  const who = d.who(side);
  switch (s.id) {
    case 'evente': {
      const loss = d.data.statuses.evente.mechanics.hpLossPerTurn ?? 0;
      d.hit(side, Math.max(1, Math.round(c.maxHp * loss)), `${who} s'évente...`, 'status');
      return;
    }
    case 'gueule_de_bois': {
      const turns = s.turns + 1;
      d.set(side, withStatus(c, { ...s, turns }));
      d.hit(side, Math.max(1, Math.round((c.maxHp * turns) / 16)), `${who} souffre de la Gueule de Bois !`, 'status');
      return;
    }
    case 'cerveau_gele':
    case 'langue_pateuse':
    case 'coma_digestif':
      return;
  }
}

/** Lance un caddie. Renvoie l'issue si le combat se termine (capture). */
function throwCaddie(d: Draft, itemId: ItemId): BattleOutcome | null {
  const item = d.data.items[itemId];
  if (!item) return null;
  d.items[itemId] = (d.items[itemId] ?? 0) - 1;
  const foe = d.get('foe');
  const success = d.rng.next() < captureChance(d.data, foe, itemId);
  // Comme une vraie capture : 3 secousses si réussite, 0 à 2 si la créature s'échappe.
  const shakes = success ? 3 : ([0, 1, 2] as const)[randInt(d.rng, 0, 2)] ?? 0;
  d.push({ type: 'captureThrow', itemId, shakes, success, text: `Tu lances un ${item.name} !` });
  if (!success) {
    d.say(`Raté ! ${foe.name} s'échappe du ${item.name} !`);
    return null;
  }
  d.say(`${foe.name} est capturé !`);
  awardXp(d, foe);
  const destination = d.team.length < d.data.teamSize ? 'team' : 'box';
  d.captured = { creature: foe, destination };
  if (destination === 'box') d.say(`${foe.name} est envoyé à la cave (équipe pleine).`);
  return 'captured';
}

/** Expérience : pleine pour les bouteilles qui ont combattu, 30 % pour le reste de l'équipe debout. */
function awardXp(d: Draft, foe: CreatureState): void {
  const xp = xpReward(foe, d.base.kind === 'trainer');
  d.participants.add(d.active);
  d.team.forEach((c, i) => {
    if (isKO(c) || c.level >= MAX_LEVEL) return;
    const amount = Math.max(1, Math.round(d.participants.has(i) ? xp : xp * 0.3));
    const { creature, levelsReached } = gainXp(d.data, c, amount);
    d.team[i] = creature;
    d.push({ type: 'xp', teamIndex: i, amount, hpAfter: creature.hp, text: `${c.name} gagne ${amount} points d'expérience !` });
    for (const level of levelsReached) d.push({ type: 'levelUp', teamIndex: i, level, text: `${c.name} monte au niveau ${level} !` });
  });
  d.participants = new Set();
}

function checkEnd(d: Draft): Continuation {
  if (isKO(d.get('foe'))) {
    const foe = d.get('foe');
    d.push({ type: 'faint', side: 'foe', text: `${foe.name} ennemi est K.O. !` });
    awardXp(d, foe);
    const next = d.foes.findIndex((c) => !isKO(c));
    if (next >= 0) {
      d.foeIndex = next;
      const c = d.get('foe');
      d.seen.add(c.speciesId);
      d.participants.add(d.active);
      d.sendOut('foe', `${d.base.trainerName ?? 'Le dresseur'} envoie ${c.name} !`);
      return { tag: 'action' };
    }
    return { tag: 'end', outcome: 'won' };
  }
  if (isKO(d.get('player'))) {
    d.push({ type: 'faint', side: 'player', text: `${d.get('player').name} est K.O. !` });
    if (d.team.some((c) => !isKO(c))) return { tag: 'forcedSwitch' };
    d.say("Tu n'as plus de bouteille en état... Tu retournes au Comptoir.");
    return { tag: 'end', outcome: 'lost' };
  }
  return { tag: 'action' };
}

/** Espèce connue de la base (garde-fou pour les créatures venues de sauvegardes anciennes). */
export const knownSpecies = (data: GameData, c: CreatureState): boolean => speciesOf(data, c.speciesId) !== undefined;
