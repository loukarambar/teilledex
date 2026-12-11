import { DB, species } from './data.js';
import { levelMult } from '../build/core/index.js';

// ---------- Niveaux et expérience (ajout, à valider : non définis dans le Sheets) ----------
export const MAX_LEVEL = 50;
/**
 * Multiplicateur de stats selon le niveau : une seule formule, celle du cœur (core/creature.ts), pour
 * que les bouteilles créées à un niveau et celles qui y montent en combat aient les mêmes stats.
 */
export { levelMult };
/** Points d'expérience pour passer du niveau L au suivant. */
export const xpToNext = (level) => 3 * level * level + 20;
const RARITY_XP = { commune: 40, peu_commune: 55, rare: 75, epique: 100, legendaire: 140 };
/** Expérience gagnée en battant (ou capturant) une créature. */
export function xpReward(foe, trainer = false) {
  return Math.round((RARITY_XP[foe.rarityId] ?? 40) * (foe.level ?? 5) / 3.2 * (trainer ? 1.5 : 1));
}

/** Recalcule les stats selon l'espèce, le niveau et un éventuel bonus (bouteille vieillie) ; garde les PV perdus. */
export function applyLevel(c) {
  const sp = species(c.speciesId);
  const f = levelMult(c.level) * (c.boost ?? 1);
  const lost = (c.maxHp ?? 0) - (c.hp ?? 0);
  c.stats = Object.fromEntries(Object.entries(sp.stats).map(([k, v]) => [k, Math.max(1, Math.round(v * f))]));
  c.maxHp = c.stats.hp;
  c.hp = c.hp <= 0 ? 0 : Math.max(1, Math.min(c.maxHp, c.maxHp - Math.max(0, lost)));
  return c;
}

/** Ajoute de l'expérience. Renvoie la liste des niveaux atteints. */
export function gainXp(c, amount) {
  const reached = [];
  c.xp = (c.xp ?? 0) + amount;
  while (c.level < MAX_LEVEL && c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level);
    c.level++;
    reached.push(c.level);
  }
  if (c.level >= MAX_LEVEL) c.xp = 0;
  if (reached.length) { applyLevel(c); c.leveledFrom ??= c.level - reached.length; }
  return reached;
}

/** Niveau requis pour évoluer en un cocktail : selon la rareté de la bouteille d'origine, +8 au 2e stade. */
const EVO_LEVEL = { commune: 12, peu_commune: 15, rare: 18, epique: 22, legendaire: 26 };
export function evolutionLevel(cocktail) {
  const base = species(cocktail.baseBottleId) ?? species(cocktail.evolvesFromId);
  return (EVO_LEVEL[base?.rarityId] ?? 15) + (cocktail.stage > 1 ? 8 : 0);
}

/** Crée une instance de créature (bouteille ou cocktail) à partir de son ID, au niveau voulu. */
export function createCreature(speciesId, level = 5) {
  const sp = species(speciesId);
  if (!sp) throw new Error(`Espèce inconnue : ${speciesId}`);
  const c = {
    speciesId,
    name: sp.name,
    profileId: sp.profileId,
    rarityId: sp.rarityId,
    level: Math.max(1, Math.min(MAX_LEVEL, Math.round(level))),
    xp: 0,
    stats: { ...sp.stats },
    hp: sp.stats.hp,
    maxHp: sp.stats.hp,
    status: null,
    // Attaques pas encore écrites (ex. Kir Normand C41) : on reprend celles de la bouteille de base.
    moves: (sp.attackIds?.length ? sp.attackIds : species(sp.evolvesFromId ?? sp.baseBottleId)?.attackIds ?? [])
      .map((id) => DB.attacks[id])
      .filter(Boolean)
      .map((a) => ({ id: a.id, pp: a.pp, maxPp: a.pp })),
  };
  applyLevel(c);
  c.hp = c.maxHp;
  return c;
}

/** Anciennes sauvegardes : les créatures sans niveau en reçoivent un. */
export function ensureLevel(c, level) {
  if (c.level) return c;
  c.level = level; c.xp = 0;
  const ratio = c.maxHp ? c.hp / c.maxHp : 1;
  applyLevel(c);
  c.hp = Math.round(c.maxHp * ratio);
  return c;
}

export function isKO(c) {
  return c.hp <= 0;
}

export function healFull(c) {
  c.hp = c.maxHp;
  c.status = null;
  c.moves.forEach((m) => (m.pp = m.maxPp));
}

export function profileName(id) {
  return DB.profiles[id]?.name ?? id;
}

/**
 * Fait évoluer une créature en cocktail : nouvelles stats, profil et attaques.
 * Les PV gardent la même proportion ; le statut est conservé.
 */
export function evolveCreature(c, cocktailId) {
  const next = createCreature(cocktailId, c.level ?? 5);
  const ratio = c.maxHp ? c.hp / c.maxHp : 1;
  Object.assign(c, {
    speciesId: next.speciesId,
    name: next.name,
    profileId: next.profileId,
    rarityId: next.rarityId,
    moves: next.moves,
  });
  applyLevel(c);
  c.hp = Math.max(1, Math.round(c.maxHp * ratio));
  return c;
}
