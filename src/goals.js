// Ce qui donne envie de « faire encore un combat » : statistiques, série de captures, bouteilles
// millésimées (variantes rares et dorées), défis du jour et médailles à paliers.
// Tout vit dans la sauvegarde : st.stats, st.chain, st.daily, st.medals, st.millesimes.
import { DB } from './data.js';
import { SECRET_COUNT } from './maps.js';
import { eventMod } from './events.js';

// ---------- Statistiques ----------
const STAT_KEYS = ['wins', 'captures', 'trainerWins', 'lairs', 'evolutions', 'millesimes', 'steps', 'drops', 'bestChain', 'chain3', 'dailies', 'minigames'];

export function ensureGoals(st) {
  st.stats ??= {};
  for (const k of STAT_KEYS) st.stats[k] ??= 0;
  st.chain ??= { id: null, n: 0 };
  st.medals ??= {};
  st.millesimes ??= {};
  return st;
}

/** Ajoute n à une statistique (les défis et médailles la lisent ensuite). */
export function bump(st, key, n = 1) {
  ensureGoals(st);
  st.stats[key] = (st.stats[key] ?? 0) + n;
}

const give = (st, reward) => { for (const r of reward) st.items[r.item] = (st.items[r.item] ?? 0) + r.qty; };
export const rewardLabel = (reward) => reward.map((r) => `${DB.items[r.item]?.name ?? r.item}${r.qty > 1 ? ` ×${r.qty}` : ''}`).join(', ');

// ---------- Série et millésimes ----------
const MILLESIME_BASE = 1 / 40;
export const MILLESIME_BOOST = 1.12; // stats d'une bouteille millésimée

/** Chance qu'une bouteille sauvage qui apparaît soit millésimée (série en cours et nuit la favorisent). */
export function millesimeChance(st, speciesId, night = false) {
  const chain = st.chain?.id === speciesId ? st.chain.n : 0;
  const ev = eventMod('millesime');
  return Math.min(ev > 1 ? 0.5 : 0.2, MILLESIME_BASE * (1 + chain) * (night ? 1.5 : 1) * ev);
}

/** Chance d'ingrédient laissé par une bouteille sauvage vaincue : monte avec la série. */
export const dropChance = (st, speciesId) => (eventMod('drop', 0) ? 1 : 0) || Math.min(0.75, 0.35 + (st.chain?.id === speciesId ? st.chain.n : 0) * 0.08);

/**
 * Met la série à jour après un combat sauvage. Vaincre ou capturer la même espèce à la suite l'allonge ;
 * une autre espèce la recommence à 1 ; fuir ou perdre la casse.
 */
export function chainAfterBattle(st, speciesId, outcome) {
  ensureGoals(st);
  const before = st.chain.n;
  if (outcome === 'won' || outcome === 'captured') {
    st.chain = st.chain.id === speciesId ? { id: speciesId, n: st.chain.n + 1 } : { id: speciesId, n: 1 };
    st.stats.bestChain = Math.max(st.stats.bestChain, st.chain.n);
    if (st.chain.n === 3) st.stats.chain3++;
  } else st.chain = { id: null, n: 0 };
  return { ...st.chain, broken: before >= 2 && st.chain.n === 0 };
}

// ---------- Défis du jour ----------
const DAILY_POOL = [
  { stat: 'captures', n: 3, text: 'Capturer 3 bouteilles' },
  { stat: 'captures', n: 5, text: 'Capturer 5 bouteilles' },
  { stat: 'wins', n: 5, text: 'Vaincre 5 bouteilles sauvages' },
  { stat: 'wins', n: 8, text: 'Vaincre 8 bouteilles sauvages' },
  { stat: 'trainerWins', n: 1, text: 'Gagner 1 duel de dresseur (revanche comprise)' },
  { stat: 'lairs', n: 2, text: 'Fouiller 2 cachettes habitées' },
  { stat: 'steps', n: 400, text: 'Marcher 400 pas' },
  { stat: 'chain3', n: 1, text: 'Atteindre une série de 3' },
  { stat: 'drops', n: 3, text: 'Récolter 3 ingrédients sur des bouteilles' },
  { stat: 'minigames', n: 3, text: 'Jouer 3 parties de mini-jeux' },
];
const DAILY_REWARDS = [
  [{ item: 'panier', qty: 3 }], [{ item: 'super_caddie', qty: 1 }], [{ item: 'glacon', qty: 2 }],
  [{ item: 'grand_verre_eau', qty: 1 }], [{ item: 'eau_gazeuse_soin', qty: 2 }], [{ item: 'super_caddie', qty: 2 }],
];
const DAILY_BONUS = [{ item: 'hyper_caddie', qty: 1 }];
const STREAK_BONUS = [{ item: 'chariot_dore', qty: 1 }];

export const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNumber = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Les trois défis d'une date (les mêmes pour tout le monde ce jour-là, jamais deux fois la même statistique). */
export function dailyFor(key) {
  const rnd = seeded(dayNumber(key) * 2654435761);
  const pool = [...DAILY_POOL];
  const out = [];
  while (out.length < 3) {
    const c = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    if (out.some((o) => o.stat === c.stat)) continue;
    out.push({ ...c, reward: DAILY_REWARDS[Math.floor(rnd() * DAILY_REWARDS.length)] });
  }
  return out;
}

/** Prépare les défis d'aujourd'hui (nouvelle journée : compteurs repris à zéro, série de jours mise à jour). */
export function ensureDaily(st, key = todayKey()) {
  ensureGoals(st);
  if (st.daily?.date === key) return st.daily;
  const prev = st.daily;
  // La série de jours tient si la veille a été terminée en entier
  const streak = prev?.bonus && dayNumber(key) - dayNumber(prev.date) === 1 ? prev.streak ?? 0 : 0;
  st.daily = { date: key, base: { ...st.stats }, done: [false, false, false], bonus: false, streak };
  return st.daily;
}

/** État affichable des défis du jour. */
export function dailyStatus(st, key = todayKey()) {
  const d = ensureDaily(st, key);
  return dailyFor(key).map((c, i) => {
    const have = Math.min(c.n, (st.stats[c.stat] ?? 0) - (d.base[c.stat] ?? 0));
    return { ...c, have: d.done[i] ? c.n : Math.max(0, have), done: d.done[i] };
  });
}

// ---------- Médailles ----------
const dexCount = (st, what) => Object.values(st.dex).filter((v) => (what === 'seen' ? true : v === 'captured')).length;
const TIER_NAMES = ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant'];
const TIER_REWARDS = [
  [{ item: 'panier', qty: 3 }], [{ item: 'super_caddie', qty: 2 }], [{ item: 'hyper_caddie', qty: 2 }],
  [{ item: 'chariot_dore', qty: 1 }], [{ item: 'chariot_dore', qty: 2 }],
];
export const tierName = (i) => TIER_NAMES[i] ?? 'Diamant';
export const tierReward = (i) => TIER_REWARDS[Math.min(i, TIER_REWARDS.length - 1)];

export const MEDALS = [
  { id: 'collection', name: 'Collectionneur', desc: 'Espèces capturées', value: (st) => dexCount(st, 'captured'), tiers: [5, 15, 30, 45, 62] },
  { id: 'curieux', name: 'Œil du sommelier', desc: 'Espèces aperçues', value: (st) => dexCount(st, 'seen'), tiers: [10, 25, 45, 62] },
  { id: 'bagarreur', name: 'Pilier de comptoir', desc: 'Bouteilles sauvages vaincues', value: (st) => st.stats.wins, tiers: [10, 50, 150, 400] },
  { id: 'duelliste', name: 'Duelliste', desc: 'Duels de dresseurs gagnés', value: (st) => st.stats.trainerWins, tiers: [3, 10, 25, 60] },
  { id: 'mixologue', name: 'Mixologue', desc: 'Évolutions réussies au Shaker', value: (st) => st.stats.evolutions, tiers: [1, 5, 12, 25] },
  { id: 'fouineur', name: 'Fouineur de fûts', desc: 'Cachettes fouillées', value: (st) => st.stats.lairs, tiers: [3, 10, 25] },
  { id: 'explorateur', name: 'Explorateur', desc: 'Curiosités notées au carnet', value: (st) => Object.keys(st.flags).filter((k) => k.startsWith('secret_')).length, tiers: [3, 8, SECRET_COUNT] },
  { id: 'marcheur', name: 'Grand marcheur', desc: 'Pas parcourus', value: (st) => st.stats.steps, tiers: [500, 3000, 10000, 30000] },
  { id: 'millesime', name: 'Chasseur de millésimes', desc: 'Bouteilles millésimées capturées', value: (st) => st.stats.millesimes, tiers: [1, 3, 8, 20] },
  { id: 'serie', name: 'Sur sa lancée', desc: 'Plus longue série sur une espèce', value: (st) => st.stats.bestChain, tiers: [3, 6, 10, 20] },
  { id: 'assidu', name: 'Habitué', desc: 'Défis du jour réussis', value: (st) => st.stats.dailies, tiers: [3, 12, 30, 90] },
  { id: 'forain', name: 'Roi de la fête foraine', desc: 'Parties de mini-jeux', value: (st) => st.stats.minigames, tiers: [5, 25, 75, 200] },
  { id: 'or_forain', name: 'Pouce d\'or', desc: 'Mini-jeux terminés au palier Or', value: (st) => Object.values(st.minigames ?? {}).filter((r) => r.tier >= 3).length, tiers: [1, 4, 9] },
];

/** État affichable des médailles : palier atteint, valeur, prochain objectif. */
export function medalStatus(st) {
  ensureGoals(st);
  return MEDALS.map((m) => {
    const tier = st.medals[m.id] ?? 0; // nombre de paliers déjà récompensés
    const value = m.value(st);
    const next = m.tiers[tier] ?? null;
    return { ...m, tier, value, next, max: tier >= m.tiers.length };
  });
}

export const medalCount = (st) => MEDALS.reduce((n, m) => n + (st.medals?.[m.id] ?? 0), 0);
export const medalTotal = () => MEDALS.reduce((n, m) => n + m.tiers.length, 0);

/**
 * Vérifie défis et médailles ; donne les récompenses et renvoie les annonces à afficher
 * ({ title, text, gold }). À appeler régulièrement : ne fait rien si rien n'a changé.
 */
export function pollGoals(st, key = todayKey()) {
  ensureGoals(st);
  const news = [];
  if (!st.team.length) return news; // rien avant la première bouteille
  const d = ensureDaily(st, key);
  dailyStatus(st, key).forEach((c, i) => {
    if (c.done || c.have < c.n) return;
    d.done[i] = true;
    st.stats.dailies++;
    give(st, c.reward);
    news.push({ title: 'Défi du jour réussi !', text: `${c.text} · ${rewardLabel(c.reward)}`, sound: 'quest' });
  });
  if (!d.bonus && d.done.every(Boolean)) {
    d.bonus = true;
    d.streak = (d.streak ?? 0) + 1;
    const reward = [...DAILY_BONUS, ...(d.streak % 3 === 0 ? STREAK_BONUS : [])];
    give(st, reward);
    news.push({ title: `Les 3 défis du jour ! ${d.streak > 1 ? `${d.streak} jours d'affilée` : ''}`.trim(), text: `Bonus : ${rewardLabel(reward)}. Reviens demain pour de nouveaux défis.`, gold: true, sound: 'medal' });
  }
  for (const m of MEDALS) {
    const value = m.value(st);
    let tier = st.medals[m.id] ?? 0;
    while (tier < m.tiers.length && value >= m.tiers[tier]) {
      const reward = tierReward(tier);
      give(st, reward);
      news.push({ title: `Médaille ${tierName(tier)} : ${m.name}`, text: `${m.desc} : ${m.tiers[tier]} · ${rewardLabel(reward)}`, gold: true, sound: 'medal' });
      tier++;
    }
    st.medals[m.id] = tier;
  }
  return news;
}
