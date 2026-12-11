// Instances de créatures (bouteilles et cocktails) : forme typée et fonctions pures.
// Aucune fonction ne modifie son argument : elles renvoient une nouvelle créature.

import { speciesOf, type GameData, type ProfileId, type RarityId, type SpeciesId, type StatBlock, type StatusId, type AttackId } from './data.ts';

export interface MoveSlot {
  readonly id: AttackId;
  readonly pp: number;
  readonly maxPp: number;
}

export interface StatusState {
  readonly id: StatusId;
  /** Coma Digestif : tours de sommeil restants. Gueule de Bois : tours écoulés. */
  readonly turns: number;
}

export interface CreatureState {
  readonly speciesId: SpeciesId;
  readonly name: string;
  readonly profileId: ProfileId;
  readonly rarityId: RarityId;
  readonly level: number;
  readonly xp: number;
  readonly stats: StatBlock;
  readonly hp: number;
  readonly maxHp: number;
  readonly status: StatusState | null;
  readonly moves: readonly MoveSlot[];
  /** Bonus de stats des bouteilles vieillies (1 = aucun). */
  readonly boost?: number;
  /** Niveau avant la dernière série de montées (affichage). */
  readonly leveledFrom?: number;
}

export const MAX_LEVEL = 50;
/** Les stats du Sheets sont celles du niveau 25 : ×0,62 au niveau 1, ×1,4 au niveau 50. */
export const levelMult = (level: number): number => 0.6 + level * 0.016;
export const xpToNext = (level: number): number => 3 * level * level + 20;

const RARITY_XP: Readonly<Record<string, number>> = { commune: 40, peu_commune: 55, rare: 75, epique: 100, legendaire: 140 };
export function xpReward(foe: Pick<CreatureState, 'rarityId' | 'level'>, trainer: boolean): number {
  return Math.round(((RARITY_XP[foe.rarityId] ?? 40) * foe.level) / 3.2 * (trainer ? 1.5 : 1)); // réglé par la simulation de partie
}

export const isKO = (c: Pick<CreatureState, 'hp'>): boolean => c.hp <= 0;

/** Recalcule les stats selon l'espèce, le niveau et le bonus ; conserve les PV perdus. */
export function applyLevel(data: GameData, c: CreatureState): CreatureState {
  const sp = speciesOf(data, c.speciesId);
  if (!sp) return c;
  const f = levelMult(c.level) * (c.boost ?? 1);
  const scale = (v: number): number => Math.max(1, Math.round(v * f));
  const stats: StatBlock = { hp: scale(sp.stats.hp), atk: scale(sp.stats.atk), def: scale(sp.stats.def), spd: scale(sp.stats.spd) };
  const lost = Math.max(0, c.maxHp - c.hp);
  const hp = c.hp <= 0 ? 0 : Math.max(1, Math.min(stats.hp, stats.hp - lost));
  return { ...c, stats, maxHp: stats.hp, hp };
}

export interface XpGain {
  readonly creature: CreatureState;
  readonly levelsReached: readonly number[];
}

export function gainXp(data: GameData, c: CreatureState, amount: number): XpGain {
  const reached: number[] = [];
  let level = c.level;
  let xp = c.xp + amount;
  while (level < MAX_LEVEL && xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level++;
    reached.push(level);
  }
  if (level >= MAX_LEVEL) xp = 0;
  if (!reached.length) return { creature: { ...c, xp }, levelsReached: reached };
  const leveled = applyLevel(data, { ...c, level, xp, leveledFrom: c.leveledFrom ?? c.level });
  return { creature: leveled, levelsReached: reached };
}

export const withHp = (c: CreatureState, hp: number): CreatureState => ({ ...c, hp: Math.max(0, Math.min(c.maxHp, hp)) });
export const withStatus = (c: CreatureState, status: StatusState | null): CreatureState => ({ ...c, status });

export function spendPp(c: CreatureState, moveIndex: number): CreatureState {
  return { ...c, moves: c.moves.map((m, i) => (i === moveIndex ? { ...m, pp: Math.max(0, m.pp - 1) } : m)) };
}

/** Soin complet (comptoir, défaite) : PV, statut et PP. */
export function healed(c: CreatureState): CreatureState {
  return { ...c, hp: c.maxHp, status: null, moves: c.moves.map((m) => ({ ...m, pp: m.maxPp })) };
}
