// Données minimales pour les tests (pas de fetch, pas de JSON du Sheets).
import type { GameData, SpeciesData, StatusData, StatusId } from '../data.ts';
import { PROFILE_IDS } from '../data.ts';
import type { CreatureState } from '../creature.ts';

const sp = (id: string, profileId: SpeciesData['profileId'], stats: SpeciesData['stats'], attackIds: string[]): SpeciesData => ({
  id, name: id, profileId, rarityId: 'commune', stats, attackIds, captureRates: {}, evolvesFromId: null, baseBottleId: null,
});

const statuses: Record<StatusId, StatusData> = {
  evente: { id: 'evente', name: 'Éventé', mechanics: { hpLossPerTurn: 0.1, atkMultiplier: 0.7 } },
  gueule_de_bois: { id: 'gueule_de_bois', name: 'Gueule de Bois', mechanics: { escalatingDamagePerTurn: true } },
  cerveau_gele: { id: 'cerveau_gele', name: 'Cerveau Gelé', mechanics: { spdMultiplier: 0.5, skipTurnChance: 0.25 } },
  langue_pateuse: { id: 'langue_pateuse', name: 'Langue Pâteuse', mechanics: { selfHitChance: 0.3333 } },
  coma_digestif: { id: 'coma_digestif', name: 'Coma Digestif', mechanics: { sleepTurnsMin: 1, sleepTurnsMax: 3 } },
};

const neutral = Object.fromEntries(PROFILE_IDS.map((a) => [a, Object.fromEntries(PROFILE_IDS.map((d) => [d, 1]))])) as GameData['multipliers'];

export const DATA: GameData = {
  teamSize: 2,
  bottles: {
    FAST: sp('FAST', 'bulles_soif', { hp: 100, atk: 60, def: 50, spd: 90 }, ['HIT', 'BURN']),
    SLOW: sp('SLOW', 'sec_frappe', { hp: 100, atk: 60, def: 50, spd: 10 }, ['HIT']),
    TANK: sp('TANK', 'fut_tourbe', { hp: 400, atk: 10, def: 400, spd: 5 }, ['HIT']),
  },
  cocktails: {},
  attacks: {
    HIT: { id: 'HIT', name: 'Coup de Coude', category: 'strike', power: 400, accuracy: 1, pp: 10, effect: null },
    BURN: { id: 'BURN', name: 'Souffle', category: 'status', power: null, accuracy: 1, pp: 1, effect: '100 % de chances de rendre Éventé.' },
  },
  statuses,
  items: {
    panier: { id: 'panier', name: 'Panier', category: 'caddie', captureMultiplier: 1, cures: [] },
    chariot: { id: 'chariot', name: 'Chariot', category: 'caddie', captureMultiplier: 100, cures: [] },
    eau: { id: 'eau', name: "Verre d'eau", category: 'soin', captureMultiplier: null, cures: ['evente'] },
  },
  rarities: { commune: { id: 'commune', baseCaptureRate: 0.5 } },
  multipliers: neutral,
};

export function creature(id: string, over: Partial<CreatureState> = {}): CreatureState {
  const s = DATA.bottles[id];
  if (!s) throw new Error(id);
  return {
    speciesId: id, name: id, profileId: s.profileId, rarityId: 'commune', level: 5, xp: 0,
    stats: s.stats, hp: s.stats.hp, maxHp: s.stats.hp, status: null,
    moves: s.attackIds.map((a) => ({ id: a, pp: DATA.attacks[a]?.pp ?? 0, maxPp: DATA.attacks[a]?.pp ?? 0 })),
    ...over,
  };
}
