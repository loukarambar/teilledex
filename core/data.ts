// Modèle de données du jeu (issu des JSON générés depuis le Google Sheets) et validation à la frontière.
// Le cœur ne fait jamais confiance au JSON brut : `asGameData` vérifie la forme et renvoie une vue typée.

export type ProfileId = 'bulles_soif' | 'sec_frappe' | 'sucre_anis' | 'fut_tourbe' | 'terroir_raisin';
export const PROFILE_IDS: readonly ProfileId[] = ['bulles_soif', 'sec_frappe', 'sucre_anis', 'fut_tourbe', 'terroir_raisin'];

export type StatusId = 'evente' | 'gueule_de_bois' | 'cerveau_gele' | 'langue_pateuse' | 'coma_digestif';
export const STATUS_IDS: readonly StatusId[] = ['evente', 'gueule_de_bois', 'cerveau_gele', 'langue_pateuse', 'coma_digestif'];

/** Identifiants textuels du Sheets : B01 (bouteille), C01 (cocktail), B01-A1 (attaque), snake_case ailleurs. */
export type SpeciesId = string;
export type AttackId = string;
export type ItemId = string;
export type RarityId = string;

export interface StatBlock {
  readonly hp: number;
  readonly atk: number;
  readonly def: number;
  readonly spd: number;
}

export interface SpeciesData {
  readonly id: SpeciesId;
  readonly name: string;
  readonly profileId: ProfileId;
  readonly rarityId: RarityId;
  readonly stats: StatBlock;
  readonly attackIds: readonly AttackId[];
  /** Taux de capture déjà résolus par caddie (bouteilles). */
  readonly captureRates: Readonly<Record<ItemId, number>>;
  readonly evolvesFromId: SpeciesId | null;
  readonly baseBottleId: SpeciesId | null;
}

export type AttackCategory = 'strike' | 'status';

export interface AttackData {
  readonly id: AttackId;
  readonly name: string;
  readonly category: AttackCategory;
  /** null pour une attaque de statut. */
  readonly power: number | null;
  /** null : ne rate jamais. */
  readonly accuracy: number | null;
  readonly pp: number;
  readonly effect: string | null;
}

export interface StatusMechanics {
  readonly hpLossPerTurn?: number;
  readonly atkMultiplier?: number;
  readonly spdMultiplier?: number;
  readonly skipTurnChance?: number;
  readonly selfHitChance?: number;
  readonly sleepTurnsMin?: number;
  readonly sleepTurnsMax?: number;
  readonly escalatingDamagePerTurn?: boolean;
}

export interface StatusData {
  readonly id: StatusId;
  readonly name: string;
  readonly mechanics: StatusMechanics;
}

export interface ItemData {
  readonly id: ItemId;
  readonly name: string;
  readonly category: string;
  readonly captureMultiplier: number | null;
  readonly cures: readonly StatusId[];
}

export interface RarityData {
  readonly id: RarityId;
  readonly baseCaptureRate: number;
}

export interface GameData {
  readonly teamSize: number;
  readonly bottles: Readonly<Record<SpeciesId, SpeciesData>>;
  readonly cocktails: Readonly<Record<SpeciesId, SpeciesData>>;
  readonly attacks: Readonly<Record<AttackId, AttackData>>;
  readonly statuses: Readonly<Record<StatusId, StatusData>>;
  readonly items: Readonly<Record<ItemId, ItemData>>;
  readonly rarities: Readonly<Record<RarityId, RarityData>>;
  /** multipliers[attaquant][défenseur] */
  readonly multipliers: Readonly<Record<ProfileId, Readonly<Record<ProfileId, number>>>>;
}

export function speciesOf(data: GameData, id: SpeciesId): SpeciesData | undefined {
  return data.bottles[id] ?? data.cocktails[id];
}

export const isCocktail = (data: GameData, id: SpeciesId): boolean => data.cocktails[id] !== undefined;

// ---------- Validation à la frontière ----------

export class DataError extends Error {
  override readonly name = 'DataError';
}

type Json = Readonly<Record<string, unknown>>;

const isRecord = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const isProfileId = (v: unknown): v is ProfileId => typeof v === 'string' && (PROFILE_IDS as readonly string[]).includes(v);
export const isStatusId = (v: unknown): v is StatusId => typeof v === 'string' && (STATUS_IDS as readonly string[]).includes(v);

function field(o: Json, key: string, where: string): unknown {
  if (!(key in o)) throw new DataError(`${where} : champ « ${key} » manquant`);
  return o[key];
}
function str(o: Json, key: string, where: string): string {
  const v = field(o, key, where);
  if (typeof v !== 'string') throw new DataError(`${where}.${key} : texte attendu`);
  return v;
}
function num(o: Json, key: string, where: string): number {
  const v = field(o, key, where);
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new DataError(`${where}.${key} : nombre attendu`);
  return v;
}
function optNum(o: Json, key: string): number | null {
  const v = o[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
function optStr(o: Json, key: string): string | null {
  const v = o[key];
  return typeof v === 'string' ? v : null;
}
function rec(v: unknown, where: string): Json {
  if (!isRecord(v)) throw new DataError(`${where} : objet attendu`);
  return v;
}
function strList(v: unknown): readonly string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}
function numRecord(v: unknown): Readonly<Record<string, number>> {
  if (!isRecord(v)) return {};
  const out: Record<string, number> = {};
  for (const [k, x] of Object.entries(v)) if (typeof x === 'number') out[k] = x;
  return out;
}
function mapRecord<T>(v: unknown, where: string, parse: (o: Json, where: string) => T): Readonly<Record<string, T>> {
  const src = rec(v, where);
  const out: Record<string, T> = {};
  for (const [k, x] of Object.entries(src)) out[k] = parse(rec(x, `${where}.${k}`), `${where}.${k}`);
  return out;
}

function parseStats(v: unknown, where: string): StatBlock {
  const o = rec(v, where);
  return { hp: num(o, 'hp', where), atk: num(o, 'atk', where), def: num(o, 'def', where), spd: num(o, 'spd', where) };
}

function parseSpecies(o: Json, where: string): SpeciesData {
  const profileId = field(o, 'profileId', where);
  if (!isProfileId(profileId)) throw new DataError(`${where}.profileId : profil inconnu ${String(profileId)}`);
  return {
    id: str(o, 'id', where),
    name: str(o, 'name', where),
    profileId,
    rarityId: str(o, 'rarityId', where),
    stats: parseStats(field(o, 'stats', where), `${where}.stats`),
    attackIds: strList(o['attackIds']),
    captureRates: numRecord(o['captureRates']),
    evolvesFromId: optStr(o, 'evolvesFromId'),
    baseBottleId: optStr(o, 'baseBottleId'),
  };
}

function parseAttack(o: Json, where: string): AttackData {
  const category = field(o, 'category', where);
  if (category !== 'strike' && category !== 'status') throw new DataError(`${where}.category : ${String(category)}`);
  return {
    id: str(o, 'id', where),
    name: str(o, 'name', where),
    category,
    power: optNum(o, 'power'),
    accuracy: optNum(o, 'accuracy'),
    pp: num(o, 'pp', where),
    effect: optStr(o, 'effect'),
  };
}

function parseStatus(o: Json, where: string): StatusData {
  const id = field(o, 'id', where);
  if (!isStatusId(id)) throw new DataError(`${where}.id : statut inconnu ${String(id)}`);
  const m = isRecord(o['mechanics']) ? o['mechanics'] : {};
  const n = (k: string): { [key: string]: number } => {
    const v = m[k];
    return typeof v === 'number' ? { [k]: v } : {};
  };
  const mechanics: StatusMechanics = {
    ...n('hpLossPerTurn'), ...n('atkMultiplier'), ...n('spdMultiplier'), ...n('skipTurnChance'),
    ...n('selfHitChance'), ...n('sleepTurnsMin'), ...n('sleepTurnsMax'),
    ...(m['escalatingDamagePerTurn'] === true ? { escalatingDamagePerTurn: true } : {}),
  };
  return { id, name: str(o, 'name', where), mechanics };
}

function parseItem(o: Json, where: string): ItemData {
  return {
    id: str(o, 'id', where),
    name: str(o, 'name', where),
    category: str(o, 'category', where),
    captureMultiplier: optNum(o, 'captureMultiplier'),
    cures: strList(o['cures']).filter(isStatusId),
  };
}

function parseMultipliers(v: unknown): GameData['multipliers'] {
  const src = rec(v, 'multipliers');
  const out = {} as Record<ProfileId, Record<ProfileId, number>>;
  for (const a of PROFILE_IDS) {
    const row = isRecord(src[a]) ? src[a] : {};
    const r = {} as Record<ProfileId, number>;
    for (const d of PROFILE_IDS) { const x = row[d]; r[d] = typeof x === 'number' ? x : 1; }
    out[a] = r;
  }
  return out;
}

/**
 * Vérifie et convertit l'objet DB chargé par src/data.js (tables indexées par id).
 * Lève DataError au premier champ invalide : mieux vaut échouer au chargement qu'en plein combat.
 */
export function asGameData(db: unknown): GameData {
  const o = rec(db, 'DB');
  const config = rec(field(o, 'config', 'DB'), 'DB.config');
  const statuses = mapRecord(field(o, 'statuses', 'DB'), 'statuses', parseStatus);
  for (const id of STATUS_IDS) if (!statuses[id]) throw new DataError(`statuses : « ${id} » manquant`);
  return {
    teamSize: num(config, 'teamSize', 'config'),
    bottles: mapRecord(field(o, 'bottles', 'DB'), 'bottles', parseSpecies),
    cocktails: mapRecord(field(o, 'cocktails', 'DB'), 'cocktails', parseSpecies),
    attacks: mapRecord(field(o, 'attacks', 'DB'), 'attacks', parseAttack),
    statuses: statuses as Readonly<Record<StatusId, StatusData>>,
    items: mapRecord(field(o, 'items', 'DB'), 'items', parseItem),
    rarities: mapRecord(field(o, 'rarities', 'DB'), 'rarities', (r, w) => ({ id: str(r, 'id', w), baseCaptureRate: num(r, 'baseCaptureRate', w) })),
    multipliers: parseMultipliers(field(o, 'multipliers', 'DB')),
  };
}
