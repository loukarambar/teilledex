// Partie test automatique : un joueur virtuel traverse tout le jeu avec le vrai moteur de combat,
// pour mesurer la difficulté à chaque étape (niveau du joueur, taux de victoire, nombre d'essais).
//   node tools/sim/playthrough.mjs [parties=200] [profil=normal|rapide|farmeur]
// Le joueur virtuel : choisit l'attaque la plus efficace, capture les nouvelles espèces affaiblies,
// garde ses 6 meilleures bouteilles, se soigne aux comptoirs, réessaie après une défaite.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
globalThis.fetch = async (f) => ({ ok: true, json: async () => JSON.parse(await readFile(ROOT + f, 'utf8')) });
globalThis.document = undefined;

const { loadData, DB, species } = await import(ROOT + 'src/data.js');
await loadData();
const core = await import(ROOT + 'build/core/index.js');
const { createCreature, applyLevel } = await import(ROOT + 'src/creature.js');
const { MAPS } = await import(ROOT + 'src/maps.js');
const { MAP_LEVELS } = await import(ROOT + 'src/levels.js');
const DATA = core.asGameData(DB);

const RUNS = Number(process.argv[2] ?? 200);
const PROFILE = process.argv[3] ?? 'normal';
// Combats sauvages par carte traversée selon le style de joueur
const WILD = { rapide: 2, normal: 5, farmeur: 10 }[PROFILE] ?? 5;

let seed = 1;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const lv = (map) => MAP_LEVELS[map] ?? [5, 8];
const wildLevel = (map) => { const [a, b] = lv(map); return a + Math.floor(rnd() * (b - a + 1)); };

// ---------- Combat ----------
function bestMove(me, foe) {
  let best = 0, score = -1;
  me.moves.forEach((m, i) => {
    if (m.pp <= 0) return;
    const a = DB.attacks[m.id];
    const mult = DB.multipliers[me.profileId]?.[foe.profileId] ?? 1;
    const recharge = /passer son tour|recharge/i.test(a.effect ?? '') ? 0.5 : 1;
    const s = a.category === 'strike' ? (a.power ?? 0) * (a.accuracy ?? 1) * mult * recharge : 5;
    if (s > score) { score = s; best = i; }
  });
  return best;
}

function fight(team, foes, { trainer = false, capture = false, items }) {
  let s = core.startBattle({ kind: trainer ? 'trainer' : 'wild', trainerName: trainer ? 'X' : null, foes, playerTeam: team, items, weather: null, intro: null }, DATA);
  const rng = core.createRng(Math.floor(rnd() * 1e9));
  let throws = 0;
  for (let turn = 0; turn < 400; turn++) {
    s = core.skipPresentation(s);
    const p = s.phase.tag;
    if (p === 'ended') return { outcome: s.phase.outcome, team: s.core.playerTeam, items: s.core.items, captured: s.core.captured?.creature ?? null, turns: s.core.turn };
    const c = s.core;
    let cmd;
    if (p === 'choosingSwitch') {
      // Remplaçante : la plus haut niveau encore debout
      const opts = c.playerTeam.map((x, i) => [x, i]).filter(([x]) => x.hp > 0).sort((a, b) => b[0].level - a[0].level);
      cmd = { type: 'switch', teamIndex: opts[0][1] };
    } else {
      const me = c.playerTeam[c.activeIndex], foe = c.foes[c.foeIndex];
      const ball = ['hyper_caddie', 'super_caddie', 'panier'].find((id) => (c.items[id] ?? 0) > 0);
      if (capture && ball && throws < 4 && foe.hp / foe.maxHp < 0.45) { cmd = { type: 'throw', itemId: ball }; throws++; }
      else if (me.moves.every((m) => m.pp <= 0)) cmd = { type: 'flee' };
      else cmd = { type: 'attack', moveIndex: bestMove(me, foe) };
    }
    const r = core.dispatch(s, cmd, DATA, rng);
    if (!r.ok) { // commande refusée : on attaque
      const me = c.playerTeam[c.activeIndex];
      const r2 = core.dispatch(s, { type: 'attack', moveIndex: me.moves.findIndex((m) => m.pp > 0) }, DATA, rng);
      if (!r2.ok) return { outcome: 'stuck', team: c.playerTeam, items: c.items };
      s = r2.value;
    } else s = r.value;
  }
  return { outcome: 'timeout', team: s.core.playerTeam, items: s.core.items };
}

// ---------- Équipes adverses (mêmes règles que world.js) ----------
const CHAMPION_SIGNATURES = { dede_barman: ['C17'], gourou_camomille: ['C20'], champion_zone_5: ['C26', 'B10'] };
function championTeam(id, pool, level) {
  const data = DB.npcs[id] ?? {};
  const signature = data.team?.length ? data.team : (CHAMPION_SIGNATURES[id] ?? []);
  const zone = DB.zones[data.location?.zoneId];
  const total = { chantal_caisse_rapide: 2, sommelier_edouard: 3, dede_barman: 3, gourou_camomille: 4, champion_zone_5: 4 }[id] ?? 3;
  const cands = (pool ?? zone?.bottleIds ?? []).filter((x) => species(x)?.rarityId !== 'legendaire' && !signature.includes(x));
  const extras = [];
  while (extras.length < total - signature.length && cands.length) extras.push(cands.splice(Math.floor(rnd() * cands.length), 1)[0]);
  return [...extras.map((x) => createCreature(x, level - 1)), ...signature.map((x) => createCreature(x, level + 1))];
}
function trainerTeam(npc, map, starter) {
  const l = lv(map)[1] + (npc.levelBonus ?? 0);
  if (npc.rival) {
    const counter = DB.npcs.kevin_sans_glacon.starterCounter[starter] ?? 'B02';
    const evolved = { B13: 'C28', B15: 'C31', B02: 'C05' }[counter] ?? 'C05';
    const ids = map === 'route' ? ['B20', counter] : npc.finalRival ? ['B11', 'B17', 'B10', 'C42', evolved] : ['B17', 'C42', evolved];
    return ids.map((x, i) => createCreature(x, l - ids.length + 1 + i));
  }
  if (!npc.boss) return [createCreature(npc.team.at(-1), l)];
  return npc.team.map((x, i) => {
    const c = createCreature(x, l - 1 + i);
    if (npc.boost) { c.boost = npc.boost; applyLevel(c); c.hp = c.maxHp; }
    return c;
  });
}
function pickWild(map) {
  const defs = Object.values(MAPS[map].encounters ?? {});
  if (!defs.length) return null;
  const def = defs[Math.floor(rnd() * defs.length)];
  const base = def.zone ? DB.zones[def.zone].bottleIds : def.base;
  const extras = (def.extras ?? []).filter((x) => !base.includes(x) && species(x));
  const w = (x) => DB.rarities[species(x).rarityId].baseCaptureRate;
  const pool = [...base.map((id) => ({ id, w: w(id) })), ...extras.map((id) => ({ id, w: w(id) * 0.3 }))];
  let r = rnd() * pool.reduce((a, p) => a + p.w, 0);
  return (pool.find((p) => (r -= p.w) <= 0) ?? pool[0]).id;
}

// ---------- Parcours : cartes traversées, puis le boss de l'étape ----------
const ROUTE = [
  { maps: ['supermarche'], boss: { champion: 'chantal_caisse_rapide', map: 'supermarche' }, name: 'Chantal' },
  { maps: ['route', 'vignoble', 'cave'], boss: { champion: 'sommelier_edouard', map: 'cave' }, name: 'Édouard' },
  { maps: ['halles', 'ruelle', 'bar'], boss: { champion: 'dede_barman', map: 'bar' }, name: 'Dédé' },
  { maps: ['chais', 'distillerie'], boss: { champion: 'gourou_camomille', map: 'distillerie' }, name: 'Gourou' },
  { maps: ['landes', 'pena', 'bastide', 'arenes'], boss: { champion: 'champion_zone_5', map: 'arenes' }, name: 'Gaston' },
  { maps: ['col'], boss: { council: true }, name: 'Conseil (4 d\'affilée)' },
];

function playOnce(starter) {
  let team = [createCreature(starter, 5)];
  let items = { panier: 5 };
  const owned = new Set([starter]);
  const log = [];
  const heal = () => { team = team.map(core.healed); };
  const keepBest = (c) => {
    team = [...team, c].sort((a, b) => b.level - a.level).slice(0, 6);
  };
  const gift = () => { items.panier = (items.panier ?? 0) + 5; items.super_caddie = (items.super_caddie ?? 0) + 2; items.hyper_caddie = (items.hyper_caddie ?? 0) + 1; };
  let wipes = 0, retreats = 0;
  const lowTeam = () => team.reduce((a, c) => a + c.hp, 0) / team.reduce((a, c) => a + c.maxHp, 0) < 0.35;
  let where = '';
  const lose = () => { wipes++; WIPES[where] = (WIPES[where] ?? 0) + 1; heal(); };
  for (const step of ROUTE) {
    gift();
    for (const map of step.maps) {
      heal(); // un comptoir par région
      where = map;
      // Bouteilles sauvages croisées en traversant la carte
      for (let i = 0; i < (MAPS[map].encounters ? WILD : 0); i++) {
        const id = pickWild(map); if (!id) break;
        if (lowTeam()) { retreats++; heal(); }
        if (!team.some((c) => c.hp > 0)) { lose(); }
        const foe = createCreature(id, wildLevel(map));
        const r = fight(team, [foe], { capture: !owned.has(id), items });
        team = r.team; items = { ...r.items };
        if (r.outcome === 'captured' && r.captured) { owned.add(id); keepBest(r.captured); }
        if (r.outcome === 'lost') lose();
      }
      // Dresseurs de la carte (on en affronte la plupart)
      for (const npc of MAPS[map].npcs ?? []) {
        if (npc.kind !== 'trainer' || !npc.team && !npc.rival || npc.id === 'chef_banda') continue;
        if (npc.id.startsWith('conseil')) continue;
        if (!team.some((c) => c.hp > 0)) lose();
        if (npc.boss || npc.rival || lowTeam()) { if (!(npc.boss || npc.rival)) retreats++; heal(); }
        const r = fight(team, trainerTeam(npc, map, starter), { trainer: true, items });
        team = r.team;
        if (r.outcome === 'lost') { where = `${map} : ${npc.name ?? npc.id}`; lose(); where = map; }
      }
    }
    // Boss de l'étape : soins, puis jusqu'à 8 essais (avec 4 combats d'entraînement entre deux)
    const bosses = step.boss.council
      ? MAPS.palais.npcs.filter((n) => n.id.startsWith('conseil')).map((n) => ({ name: n.name, team: () => trainerTeam(n, 'palais', starter) }))
      : [{ name: step.name, team: () => championTeam(step.boss.champion, MAPS[step.boss.map].npcs.find((n) => n.id === step.boss.champion)?.pool ?? null, lv(step.boss.map)[1] + (step.boss.champion === 'chantal_caisse_rapide' ? 0 : 2)) }];
    for (const b of bosses) {
      let tries = 0, won = false;
      const foes = b.team();
      while (!won && tries < 8) {
        tries++; heal();
        const r = fight(team, foes.map(core.healed), { trainer: true, items });
        team = r.team;
        won = r.outcome === 'won';
        if (!won) {
          for (let k = 0; k < 4; k++) { heal(); const m = step.maps.at(-1); const id = pickWild(m) ?? pickWild(step.maps[0]); if (!id) break; const rr = fight(team, [createCreature(id, wildLevel(m))], { items }); team = rr.team; }
        }
      }
      const lead = Math.max(...team.map((c) => c.level));
      const avg = team.reduce((a, c) => a + c.level, 0) / team.length;
      log.push({ boss: b.name, tries, won, lead, avg, foeMax: Math.max(...foes.map((f) => f.level)), size: team.length });
    }
  }
  return { log, wipes, retreats };
}

// ---------- Statistiques ----------
const WIPES = {};
let RETREATS = 0;
const starters = DB.config.starters;
const agg = new Map();
let wipes = 0;
for (let i = 0; i < RUNS; i++) {
  seed = 1000 + i * 7919;
  const { log, wipes: w, retreats: rt } = playOnce(starters[i % starters.length]);
  wipes += w; RETREATS += rt;
  for (const e of log) {
    if (e.lost) continue;
    const a = agg.get(e.boss) ?? { n: 0, first: 0, tries: 0, fail: 0, lead: 0, avg: 0, foe: 0, size: 0 };
    a.n++; a.first += e.tries === 1 && e.won ? 1 : 0; a.tries += e.tries; a.fail += e.won ? 0 : 1;
    a.lead += e.lead; a.avg += e.avg; a.foe += e.foeMax; a.size += e.size;
    agg.set(e.boss, a);
  }
}
console.log(`\nProfil « ${PROFILE} » (${WILD} combats sauvages par carte), ${RUNS} parties\n`);
console.log('Boss'.padEnd(24), 'Niv. adverse', 'Niv. tête', 'Niv. moyen', 'Équipe', '1er essai', 'Essais', 'Échec total');
for (const [boss, a] of agg) {
  const f = (v) => (v / a.n).toFixed(1);
  console.log(boss.padEnd(24), f(a.foe).padStart(12), f(a.lead).padStart(9), f(a.avg).padStart(10), f(a.size).padStart(6), `${Math.round((a.first / a.n) * 100)} %`.padStart(9), f(a.tries).padStart(6), `${Math.round((a.fail / a.n) * 100)} %`.padStart(11));
}
console.log(`\nDéfaites hors boss (équipe K.O. sur la route) : ${(wipes / RUNS).toFixed(1)} par partie · retours se soigner : ${(RETREATS / RUNS).toFixed(1)}`);
for (const [k, v] of Object.entries(WIPES).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${k.padEnd(48)} ${(v / RUNS).toFixed(2)}`);
