// Règles de combat : fonctions pures, sans état ni rendu. Formules de config.json (à valider).

import { speciesOf, isStatusId, type AttackData, type GameData, type ItemId, type StatusId } from './data.ts';
import type { CreatureState } from './creature.ts';
import type { Rng } from './rng.ts';

export type Effectiveness = 'super' | 'weak' | 'normal';

export interface DamageRoll {
  readonly damage: number;
  readonly multiplier: number;
  readonly effectiveness: Effectiveness;
}

/** Dégâts : power × (atk / def) / 2 × multiplicateur de profil × météo × variance [0,85 ; 1]. */
export function computeDamage(data: GameData, attacker: CreatureState, defender: CreatureState, attack: AttackData, weatherMultiplier: number, rng: Rng): DamageRoll {
  const multiplier = data.multipliers[attacker.profileId][defender.profileId];
  const st = attacker.status ? data.statuses[attacker.status.id].mechanics : null;
  const atk = attacker.stats.atk * (st?.atkMultiplier ?? 1);
  const variance = 0.85 + rng.next() * 0.15;
  const damage = Math.max(1, Math.round(((attack.power ?? 0) * (atk / Math.max(1, defender.stats.def))) / 2 * multiplier * weatherMultiplier * variance));
  return { damage, multiplier, effectiveness: multiplier > 1 ? 'super' : multiplier < 1 ? 'weak' : 'normal' };
}

/** Capture : taux résolu par caddie (bottles.json) sinon formule ; bonus jusqu'à ×2 quand la cible est affaiblie. */
export function captureChance(data: GameData, target: CreatureState, itemId: ItemId): number {
  const resolved = speciesOf(data, target.speciesId)?.captureRates[itemId];
  const base = resolved ?? (data.rarities[target.rarityId]?.baseCaptureRate ?? 0) * (data.items[itemId]?.captureMultiplier ?? 0);
  const hpBonus = 1 + (1 - target.hp / Math.max(1, target.maxHp));
  return Math.min(1, base * hpBonus);
}

export interface StatusInfliction {
  readonly statusId: StatusId;
  readonly chance: number;
}

/** Statut infligé par une attaque, déduit de son texte d'effet (« 30 % de chances de … Éventé »). */
export function statusFromEffect(data: GameData, attack: AttackData): StatusInfliction | null {
  const eff = attack.effect ?? '';
  const status = Object.values(data.statuses).find((s) => eff.includes(s.name));
  if (!status || !isStatusId(status.id)) return null;
  const pct = /(\d+)\s*% de chances?/.exec(eff);
  return { statusId: status.id, chance: pct?.[1] ? Number(pct[1]) / 100 : 1 };
}

export function effectiveSpeed(data: GameData, c: CreatureState): number {
  return c.stats.spd * (c.status ? data.statuses[c.status.id].mechanics.spdMultiplier ?? 1 : 1);
}

export function fleeChance(data: GameData, me: CreatureState, foe: CreatureState): number {
  return Math.min(1, 0.5 + 0.5 * (effectiveSpeed(data, me) / Math.max(1, effectiveSpeed(data, foe))));
}

/** Le joueur agit en premier à vitesse égale. */
export const playerActsFirst = (data: GameData, me: CreatureState, foe: CreatureState): boolean =>
  effectiveSpeed(data, me) >= effectiveSpeed(data, foe);
