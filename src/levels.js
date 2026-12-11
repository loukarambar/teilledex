// Réglage de la difficulté : niveaux des bouteilles sauvages par carte. Partagé par le jeu et par la
// simulation de partie (tools/sim/playthrough.mjs) ; les dresseurs ont le haut de la fourchette,
// les champions +2 à +3.
export const MAP_LEVELS = {
  bourg: [2, 3], supermarche: [2, 5], route: [4, 8], cave: [8, 12], vignoble: [10, 14],
  halles: [13, 17], ruelle: [15, 19], bar: [17, 21], cave_oubliee: [20, 26],
  chais: [18, 22], distillerie: [20, 24],
  landes: [24, 28], pena: [28, 32], bastide: [26, 30], arenes: [34, 37],
  col: [31, 35], palais: [36, 40],
};

/**
 * Revanches des champions : niveau 40, puis +5 à chaque victoire. Le niveau maximum du jeu étant 50,
 * au-delà, l'équipe gagne un bonus de stats (+2 % par niveau « au-dessus » de 50, jusqu'à +60 %).
 */
export function rematchStrength(wins) {
  const raw = 40 + wins * 5;
  const level = Math.min(50, raw);
  const boost = 1 + Math.min(0.6, Math.max(0, raw - 50) * 0.02);
  return { level, boost, label: raw <= 50 ? `niveau ${raw}` : `niveau 50, puissance +${Math.round((boost - 1) * 100)} %` };
}
