// Chargement des JSON générés depuis le Google Sheets (source unique).
// Les fichiers restent à la racine du projet pour ne pas casser la régénération.
const FILES = {
  config: 'config.json',
  profiles: 'profiles.json',
  statuses: 'statuses.json',
  items: 'items.json',
  bottles: 'bottles.json',
  cocktails: 'cocktails.json',
  attacks: 'attacks.json',
  zones: 'zones.json',
  npcs: 'npcs.json',
};

export const DB = {};

const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));

export async function loadData() {
  const entries = await Promise.all(
    Object.entries(FILES).map(async ([key, file]) => {
      const res = await fetch(file);
      if (!res.ok) throw new Error(`Impossible de charger ${file}`);
      return [key, await res.json()];
    }),
  );
  const raw = Object.fromEntries(entries);

  DB.config = raw.config.config;
  DB.profiles = byId(raw.profiles.profiles.profiles);
  DB.multipliers = raw.profiles.profiles.multipliers;
  DB.statuses = byId(raw.statuses.statuses);
  DB.items = byId(raw.items.items);
  DB.bottles = byId(raw.bottles.bottles);
  DB.cocktails = byId(raw.cocktails.cocktails);
  DB.attacks = byId(raw.attacks.attacks);
  DB.zones = byId(raw.zones.zones);
  DB.npcs = byId(raw.npcs.npcs);
  DB.rarities = byId(DB.config.rarities);
  return DB;
}

/** Bouteille ou cocktail par ID (B.. ou C..). */
export function species(id) {
  return DB.bottles[id] || DB.cocktails[id];
}
