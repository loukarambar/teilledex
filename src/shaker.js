// Évolution au Shaker et fusion de deux bouteilles.
// Règles (config.json) : réussite = shakerSuccessRates[shaker] du cocktail (déjà résolue, plafonnée à 100 %).
// Choix de conception (non définis dans le Sheets) :
//  - les ingrédients sont consommés à chaque tentative, réussie ou non ;
//  - la 2e bouteille d'une fusion n'est consommée qu'en cas de réussite ;
//  - le meilleur Shaker du sac est utilisé automatiquement ;
//  - la fusion se débloque en battant Dédé (feature fusion_two_bottles).
import { DB } from './data.js';
import { evolveCreature, evolutionLevel } from './creature.js';

/** Meilleur Shaker possédé (multiplicateur le plus élevé), ou null. */
export function bestShaker(state) {
  return Object.values(DB.items)
    .filter((i) => i.category === 'shaker' && state.items[i.id] > 0)
    .sort((a, b) => b.successMultiplier - a.successMultiplier)[0] ?? null;
}

/** Créature d'une espèce donnée disponible pour une fusion (équipe hors créature évoluée, puis cave). */
function findFusionPartner(state, speciesId, except) {
  const inBox = state.box.find((c) => c.speciesId === speciesId);
  if (inBox) return { where: 'box', creature: inBox };
  const inTeam = state.team.find((c) => c !== except && c.speciesId === speciesId);
  return inTeam ? { where: 'team', creature: inTeam } : null;
}

/** Recettes possibles pour une créature, avec l'état de chaque prérequis. */
export function recipesFor(state, creature) {
  const shaker = bestShaker(state);
  return Object.values(DB.cocktails)
    .filter((ck) => ck.evolvesFromId === creature.speciesId)
    .map((ck) => {
      const ingredients = (ck.ingredientIds ?? []).map((id) => ({ id, name: DB.items[id]?.name ?? id, ok: state.items[id] > 0 }));
      const fusion = ck.fusionBottleId
        ? {
          id: ck.fusionBottleId,
          name: DB.bottles[ck.fusionBottleId]?.name ?? ck.fusionBottleId,
          unlocked: !!state.flags.fusion,
          ok: !!state.flags.fusion && !!findFusionPartner(state, ck.fusionBottleId, creature),
        }
        : null;
      const chance = shaker ? (ck.shakerSuccessRates?.[shaker.id] ?? 0) : 0;
      // Niveau requis (ajout) : la bouteille doit avoir assez d'expérience pour encaisser le mélange
      const need = evolutionLevel(ck);
      const level = { need, ok: (creature.level ?? 1) >= need };
      const ready = !!shaker && level.ok && ingredients.every((i) => i.ok) && (!fusion || fusion.ok);
      return { cocktail: ck, ingredients, fusion, shaker, chance, level, ready };
    });
}

/** Tente l'évolution. Renvoie { success, chance, consumedFusion }. */
export function shake(state, creature, recipe) {
  if (!recipe.ready) return { success: false, chance: 0 };
  for (const i of recipe.ingredients) state.items[i.id]--;
  const success = Math.random() < recipe.chance;
  let consumedFusion = null;
  if (success) {
    if (recipe.fusion) {
      const partner = findFusionPartner(state, recipe.fusion.id, creature);
      const list = partner.where === 'box' ? state.box : state.team;
      list.splice(list.indexOf(partner.creature), 1);
      consumedFusion = partner.creature.name;
    }
    evolveCreature(creature, recipe.cocktail.id);
    state.dex[recipe.cocktail.id] = 'captured';
  }
  return { success, chance: recipe.chance, consumedFusion };
}
