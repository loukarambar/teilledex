// Types du combat au tour par tour.
//
// Principe anti-désynchronisation : une commande du joueur est résolue INSTANTANÉMENT en entier
// (dégâts, statuts, K.O., expérience) dans `core`, et produit une chronologie d'événements.
// Le rendu rejoue cette chronologie à son rythme (animations, messages) et appelle `advance()`
// à la fin de chaque événement. Les PV affichés se déduisent des événements déjà joués
// (voir view.ts) : la vérité ne bouge jamais pendant une animation, et aucune saisie n'est
// acceptée tant que la chronologie n'est pas terminée.

import type { AttackKind } from '../attackKind.ts';
import type { AttackId, ItemId, SpeciesId, StatusId } from '../data.ts';
import type { CreatureState } from '../creature.ts';
import type { Effectiveness } from '../rules.ts';

export type Side = 'player' | 'foe';
export type BattleOutcome = 'won' | 'lost' | 'fled' | 'captured';
export type BattleKind = 'wild' | 'trainer';

/** Modificateurs de la météo de la zone (fournis par l'appelant : le cœur ne connaît pas la météo). */
export interface WeatherModifier {
  readonly id: string;
  readonly damage: Readonly<Partial<Record<AttackKind, number>>>;
  readonly message: string | null;
}

export interface BattleSetup {
  readonly kind: BattleKind;
  readonly trainerName: string | null;
  readonly foes: readonly CreatureState[];
  readonly playerTeam: readonly CreatureState[];
  readonly items: Readonly<Record<ItemId, number>>;
  readonly weather: WeatherModifier | null;
  /** Phrase d'ouverture d'un combat sauvage (sinon « Un X sauvage apparaît ! »). */
  readonly intro: string | null;
}

export interface CaptureResult {
  readonly creature: CreatureState;
  readonly destination: 'team' | 'box';
}

/** Vérité du combat : toujours à jour, même pendant que les animations rattrapent leur retard. */
export interface BattleCore {
  readonly kind: BattleKind;
  readonly trainerName: string | null;
  readonly weather: WeatherModifier | null;
  readonly playerTeam: readonly CreatureState[];
  readonly activeIndex: number;
  readonly foes: readonly CreatureState[];
  readonly foeIndex: number;
  readonly items: Readonly<Record<ItemId, number>>;
  /** Index d'équipe des bouteilles qui ont affronté l'adversaire actuel (partage d'expérience). */
  readonly participants: readonly number[];
  readonly seen: readonly SpeciesId[];
  readonly captured: CaptureResult | null;
  readonly turn: number;
}

// ---------- Chronologie ----------
interface EventBase { readonly text: string }

export type BattleEvent =
  | EventBase & { readonly type: 'message' }
  | EventBase & { readonly type: 'sendOut'; readonly side: Side; readonly index: number; readonly hp: number; readonly status: StatusId | null; readonly level: number }
  | EventBase & { readonly type: 'attack'; readonly side: Side; readonly attackId: AttackId; readonly kind: AttackKind; readonly missed: boolean }
  | EventBase & { readonly type: 'damage'; readonly side: Side; readonly amount: number; readonly hpAfter: number; readonly effectiveness: Effectiveness | 'self' | 'status' }
  | EventBase & { readonly type: 'statusInflicted'; readonly side: Side; readonly statusId: StatusId }
  | EventBase & { readonly type: 'statusCured'; readonly side: Side; readonly teamIndex: number; readonly statusId: StatusId; readonly itemId: ItemId }
  | EventBase & { readonly type: 'statusEnded'; readonly side: Side; readonly statusId: StatusId }
  | EventBase & { readonly type: 'faint'; readonly side: Side }
  | EventBase & { readonly type: 'captureThrow'; readonly itemId: ItemId; readonly shakes: 0 | 1 | 2 | 3; readonly success: boolean }
  | EventBase & { readonly type: 'xp'; readonly teamIndex: number; readonly amount: number; readonly hpAfter: number }
  | EventBase & { readonly type: 'levelUp'; readonly teamIndex: number; readonly level: number };

export type BattleEventType = BattleEvent['type'];

/** Ce qui suit la chronologie en cours. */
export type Continuation =
  | { readonly tag: 'action' }
  | { readonly tag: 'forcedSwitch' }
  | { readonly tag: 'end'; readonly outcome: BattleOutcome };

/** Ce que l'écran montrait au début de la chronologie. */
export interface Snapshot {
  readonly playerIndex: number;
  readonly foeIndex: number;
  readonly playerHp: number;
  readonly foeHp: number;
  readonly playerStatus: StatusId | null;
  readonly foeStatus: StatusId | null;
  readonly playerLevel: number;
}

// ---------- Machine à états ----------
export type BattlePhase =
  | { readonly tag: 'presenting'; readonly timeline: readonly BattleEvent[]; readonly cursor: number; readonly snapshot: Snapshot; readonly next: Continuation }
  | { readonly tag: 'choosingAction' }
  | { readonly tag: 'choosingSwitch' }
  | { readonly tag: 'ended'; readonly outcome: BattleOutcome };

export type BattlePhaseTag = BattlePhase['tag'];

export interface BattleState {
  readonly core: BattleCore;
  readonly phase: BattlePhase;
}

export type BattleCommand =
  | { readonly type: 'attack'; readonly moveIndex: number }
  | { readonly type: 'switch'; readonly teamIndex: number }
  | { readonly type: 'throw'; readonly itemId: ItemId }
  | { readonly type: 'cure'; readonly itemId: ItemId; readonly teamIndex: number }
  | { readonly type: 'flee' };

export type BattleError =
  | { readonly code: 'wrongPhase'; readonly phase: BattlePhaseTag; readonly command: BattleCommand['type'] }
  | { readonly code: 'invalidMove'; readonly moveIndex: number }
  | { readonly code: 'noPp'; readonly moveIndex: number }
  | { readonly code: 'invalidTeamIndex'; readonly teamIndex: number }
  | { readonly code: 'fainted'; readonly teamIndex: number }
  | { readonly code: 'alreadyActive'; readonly teamIndex: number }
  | { readonly code: 'noItem'; readonly itemId: ItemId }
  | { readonly code: 'notCaddie'; readonly itemId: ItemId }
  | { readonly code: 'noEffect'; readonly itemId: ItemId; readonly teamIndex: number }
  | { readonly code: 'trainerCapture' }
  | { readonly code: 'trainerFlee' };

export type Result<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };
export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
