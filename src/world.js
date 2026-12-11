import { DB, species } from './data.js';
import { input } from './input.js';
import { MAPS, TILE, ENCOUNTER_TILES, SECRET_COUNT, drawMap, drawDarkness, drawNight, drawDisco, drawLabels, isSolid, tileAt } from './maps.js';
import { drawItemIcon } from './menus.js';
import { W, H, C, SERIF, dialogBox, dialogAdvance, menu, moveIndex, text, box, glass, selection, nameplate, vignette, CREAM } from './ui.js';
import { drawIcon } from './icons.js';
import { createCreature, healFull, profileName, applyLevel } from './creature.js';
import { recipesFor } from './shaker.js';
import { EvolutionScreen } from './evolution.js';
import { QUESTS, rewardText } from './quests.js';
import { save } from './state.js';
import { drawCharacter, drawKnockedOut, drawGolfCart } from './characters.js';
import { BagScreen, DexScreen, TeamScreen, CaveScreen, WorldMapScreen, JournalScreen } from './menus.js';
import { Wildlife, Companion, pickSpecies, drawLairHint, drawEmote, drawSpark, drawCritter } from './wildlife.js';
import { WEATHERS, WEATHER_PERIOD, weatherFor, hasWeather, drawWeather, drawIce, drawWeatherChip } from './weather.js';
import { planMove, renderPosition, axisOf } from '../build/core/index.js';
import { sfx } from './sfx.js';
import { MiniGamesScreen } from './minigames.js';
import { SoundScreen, CommandsScreen } from './menus.js';
import { objectiveTarget, guideTile, drawGuide, drawPointer } from './guide.js';
import { LiveEvents } from './events.js';
import { LoginScreen, loginPending } from './login.js';
import { EndingScene } from './ending.js';
import { playMusic } from './audio.js';
import { MAP_LEVELS, rematchStrength } from './levels.js';
export { MAP_LEVELS };
import { ensureGoals, bump, pollGoals, chainAfterBattle, dropChance, millesimeChance, dailyStatus, MILLESIME_BOOST } from './goals.js';
import { dayPhase, drawDaylight, drawDayChip, drawAmbient, GroundFx } from './daylight.js';

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// Plus de combats aléatoires : les bouteilles sauvages sont visibles sur la carte (voir wildlife.js).
const LAIR_RESPAWN = 240; // secondes de jeu avant qu'une cachette vidée se repeuple
const LAIR_TEXT = {
  fut: ['Tu tapotes le fût de chêne... ça glougloute à l\'intérieur !', 'Le fût sonne creux. Quelque chose y vieillira peut-être encore.'],
  foudre: ['Tu ouvres la bonde du grand foudre... deux yeux brillent dans le noir !', 'Le foudre est vide. Une odeur de vieux bois et de fruits secs.'],
  comptoir: ['Tu jettes un œil derrière le comptoir... une bouteille planquée te fixe !', 'Derrière le comptoir : des sous-bocks et des capsules. Rien d\'autre.'],
  consigne: ['Tu soulèves le couvercle de la caisse de consigne... une bouteille en jaillit !', 'Que des capsules et un vieux ticket de PMU.'],
  carcasse: ['Dans la boîte à gants de la carcasse, une bouteille fait la sieste...', 'La boîte à gants est vide. Juste une carte routière de 1994.'],
  casier: ['Au fond du casier poussiéreux, une bouteille oubliée remue...', 'Le casier est vide. Rien que des toiles d\'araignée.'],
  cagette: ['Sous la bâche de l\'étal, une bouteille se cache entre les cagettes !', 'Des cagettes vides et une odeur de melon.'],
};
const MOVE_SPEED = 7; // tuiles par seconde
const CART_SPEED = 16; // en voiturette de golf

/**
 * Équipe d'un champion : 1 à 3 boissons au hasard. Les renforts viennent de sa zone
 * (hors légendaires) et sa boisson signature passe toujours en dernier.
 */
const levelsOf = (mapId) => MAP_LEVELS[mapId] ?? [5, 8];
const wildLevel = (mapId) => { const [a, b] = levelsOf(mapId); return a + Math.floor(Math.random() * (b - a + 1)); };

function championTeam(data, pool = null, level = 10) {
  // Dédé n'a pas d'équipe dans npcs.json : sa boisson signature est choisie ici (Old Fashioned, cocktail du Bar)
  const signature = data.team?.length ? data.team : (CHAMPION_SIGNATURES[data.id] ?? []);
  const zone = DB.zones[data.location?.zoneId];
  // Taille fixe par champion (réglée par la simulation de partie) : difficulté régulière d'une partie à l'autre
  const total = CHAMPION_SIZE[data.id] ?? 3;
  const candidates = (pool ?? zone?.bottleIds ?? []).filter((id) => species(id)?.rarityId !== 'legendaire' && !signature.includes(id));
  const extras = [];
  while (extras.length < total - signature.length && candidates.length) {
    extras.push(candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0]);
  }
  // Les renforts sont un peu en dessous, la boisson signature au-dessus
  return [...extras.map((id) => createCreature(id, level - 1)), ...signature.map((id) => createCreature(id, level + 1))];
}

// Premier champion un peu plus accessible (réglé par la simulation de partie)
const CHAMPION_LEVEL_BONUS = { chantal_caisse_rapide: 0 };
const CHAMPION_SIZE = { chantal_caisse_rapide: 2, sommelier_edouard: 3, dede_barman: 3, gourou_camomille: 4, champion_zone_5: 4 };
const CHAMPION_SIGNATURES = { dede_barman: ['C17'], gourou_camomille: ['C20'], champion_zone_5: ['C26', 'B10'] };
const REMATCH_DELAY = 600; // secondes de jeu avant qu'un dresseur accepte une revanche

const INGREDIENT_IDS = () => Object.values(DB.items).filter((i) => i.category === 'ingredient').map((i) => i.id);
const randomIngredient = () => { const ids = INGREDIENT_IDS(); return ids[Math.floor(Math.random() * ids.length)]; };

let greeted = false; // le rappel des défis du jour ne s'affiche qu'une fois par session

export class WorldScene {
  constructor(game) {
    this.game = game;
    this.dialog = [];
    // Débogage : ?meteo=gel force une météo partout
    const forced = typeof location !== "undefined" ? new URLSearchParams(location.search).get("meteo") : null;
    this.weatherOverride = WEATHERS[forced] ? forced : null;
    this.loadMap(game.state.mapId, game.state.pos, 'up');
    this.events = new LiveEvents(this);
    this.dialog = []; // file de messages { text, choice?, onDone? }
    this.choiceIndex = 0;
    this.menuOpen = false;
    this.menuIndex = 0;
    this.goalTimer = 1.5;
    if (!greeted && game.state.team.length) {
      greeted = true;
      const left = dailyStatus(game.state).filter((c) => !c.done).length;
      if (left) this.toast(`${left} défi${left > 1 ? 's' : ''} du jour à relever : Menu > Journal > Défis.`, { title: 'Bon retour !' });
    }
    // Pendant l'absence, la cave a travaillé : les bouteilles rangées vieillissent et produisent des ingrédients
    this.offlineEarnings(game.state);
    // Cadeau de connexion du jour (série sur 7 jours)
    if (loginPending(game.state)) {
      this.overlay = new LoginScreen(game.state, (msg, streak) => this.toast(msg, { title: streak > 1 ? `Cadeau du jour · série de ${streak} jours` : 'Cadeau du jour', gold: true }));
    }
  }

  offlineEarnings(st) {
    const now = Date.now(), last = st.lastSeen;
    st.lastSeen = now;
    if (!last || !st.box?.length) return;
    const hours = Math.min(12, (now - last) / 36e5);
    if (hours < 0.5) return;
    const n = Math.min(15, Math.max(1, Math.floor(hours * (1 + st.box.length / 15))));
    const got = {};
    for (let i = 0; i < n; i++) { const id = randomIngredient(); got[id] = (got[id] ?? 0) + 1; }
    const baskets = Math.floor(hours / 2);
    if (baskets) got.panier = (got.panier ?? 0) + baskets;
    for (const [id, q] of Object.entries(got)) st.items[id] = (st.items[id] ?? 0) + q;
    const list = Object.entries(got).map(([id, q]) => `${DB.items[id].name}${q > 1 ? ` ×${q}` : ''}`).join(', ');
    const h = hours >= 1 ? `${Math.floor(hours)} h` : `${Math.round(hours * 60)} min`;
    this.toast(`Ta cave a travaillé ${h} : ${list}.`, { title: 'Pendant ton absence', gold: true, sound: 'pickup' });
    save(st);
  }

  /** Charge une carte et place le joueur (pos par défaut : départ de la carte). */
  loadMap(mapId, pos, dir = 'down') {
    const st = this.game.state;
    this.map = MAPS[mapId] ?? MAPS.bourg;
    st.mapId = MAPS[mapId] ? mapId : 'bourg';
    const p = pos ?? this.map.start;
    // Position et regard du joueur : vérité dans le store du cœur (tranche `exploration`).
    this.game.store.getState().actions.placePlayer(st.mapId, { x: p.x, y: p.y }, dir);
    this.player ??= this.playerView();
    st.pos = { x: p.x, y: p.y };
    // Copie des PNJ : un champion battu s'écarte du passage
    this.npcs = this.buildNpcs();
    st.flags[`visited_${st.mapId}`] = true;
    // Objets au sol pas encore ramassés
    this.pickups = (this.map.pickups ?? []).filter((p) => !st.flags[this.pickKey(p)]);
    // Pas de voiturette en intérieur : on la laisse dehors
    if (!this.map.outdoor) st.riding = false;
    // Météo de la région (on arrive sur l'îlot du lac : la glace tient forcément encore)
    st.clock ??= 0;
    ensureGoals(st);
    st.lairs ??= {};
    const kind = this.currentWeather();
    this.weather = { kind: this.inLake(p) ? 'gel' : kind, prev: null, fade: 1 };
    this.toasts ??= [];
    this.groundFx = new GroundFx();
    this.engage = null;
    this.grace = 1.5;
    this.events?.onMapChange();
    this.wildlife = new Wildlife(this);
    this.companion = new Companion(this);
  }

  // ---------- Jour et nuit ----------
  /** Les cartes en plein air suivent l'horloge du jeu (la Ruelle reste dans sa nuit, les caves dans le noir). */
  get hasDaylight() { return !!this.map.outdoor && !this.map.night && !this.map.dark; }
  get phase() { return dayPhase(this.game.state.clock); }
  isNight() { return this.map.night || (this.hasDaylight && this.phase.night > 0.5); }

  // ---------- Météo ----------
  get frozen() { return !!WEATHERS[this.weather?.kind]?.freezes; }
  inLake(p) { const l = this.map.lake; return !!l && p.x >= l.x && p.x < l.x + l.w && p.y >= l.y && p.y < l.y + l.h; }
  /** Case infranchissable (l'eau gelée devient praticable). */
  blocked(x, y) { return isSolid(this.map, x, y) && !(this.frozen && tileAt(this.map, x, y) === '~'); }

  /** Météo voulue pour la carte actuelle (les intérieurs n'en ont pas). */
  currentWeather() {
    const st = this.game.state;
    if (!hasWeather(st.mapId)) return null;
    return this.weatherOverride ?? weatherFor(st.mapId, Math.floor(st.clock / WEATHER_PERIOD));
  }

  /** Bulletin suivant quand la période change (jamais pendant qu'on est sur la glace). */
  updateWeather(dt) {
    const st = this.game.state;
    const before = dayPhase(st.clock).name;
    st.clock += dt;
    const after = dayPhase(st.clock).name;
    if (after !== before && this.hasDaylight) {
      if (after === 'nuit') this.toast('La nuit tombe. Les bouteilles millésimées sortent plus volontiers...');
      else if (after === 'jour') this.toast('Le jour se lève sur la région.');
    }
    const w = this.weather;
    if (w.fade < 1) w.fade = Math.min(1, w.fade + dt / 3);
    const want = this.currentWeather();
    if (!want || want === w.kind) return;
    const pl = this.player;
    if (this.inLake(pl) || tileAt(this.map, pl.x, pl.y) === '~' || tileAt(this.map, Math.round(pl.px), Math.round(pl.py)) === '~') return;
    this.weather = { kind: want, prev: w.kind, fade: 0 };
    this.toast(`Le temps change : ${WEATHERS[want].name.toLowerCase()}.${WEATHERS[want].freezes ? ' L\'eau gèle !' : WEATHERS[w.kind]?.freezes ? ' La glace fond.' : ''}`);
  }

  /** Force une météo (débogage : ?meteo=gel, ou teilledex.world.setWeather('pluie')). */
  setWeather(kind) {
    this.weatherOverride = WEATHERS[kind] ? kind : null;
    const want = this.currentWeather();
    if (want !== this.weather.kind) this.weather = { kind: want, prev: this.weather.kind, fade: 0 };
  }

  /**
   * Message non bloquant. Les annonces importantes (opts.title, opts.gold) font la queue et passent une
   * par une ; un simple message d'ambiance remplace celui qui attendait déjà.
   */
  toast(text, opts = {}) {
    const tt = { text, t: 0, ...opts };
    if (!tt.title) this.toasts = this.toasts.filter((o) => o.title);
    this.toasts.push(tt);
    if (this.toasts.length > 8) this.toasts.splice(1, this.toasts.length - 8);
  }

  // ---------- Faune, cachettes ----------
  /** Le monde est en pause (dialogue, menu, fondu, combat qui se prépare). */
  busy() { return !!(this.dialog.length || this.menuOpen || this.overlay || this.fade || this.alert || this.engage); }
  canEngage() { return this.grace <= 0 && !this.game.state.riding && this.game.state.team.some((c) => c.hp > 0) && !this.busy(); }

  /** Une bouteille sauvage engage le combat : petit bond, « ! », puis combat. */
  engageWild(w) {
    if (this.engage) return;
    w.emote = { kind: '!', t: 0, life: 0.8 };
    sfx('encounter');
    this.engage = { wild: w, t: 0 };
  }

  lairKey(l) { return `lair_${this.game.state.mapId}_${l.x}_${l.y}`; }
  lairFull(l) {
    const st = this.game.state;
    const emptied = st.lairs[this.lairKey(l)];
    return emptied == null || st.clock - emptied > LAIR_RESPAWN;
  }

  /** Ce que le compagnon peut flairer : objets cachés, curiosités pas encore notées, cachettes habitées. */
  hiddenThings() {
    const st = this.game.state;
    const out = [];
    for (const p of this.pickups) if (!p.visible) out.push({ x: p.x, y: p.y, key: this.pickKey(p) });
    for (const sc of this.map.secrets ?? []) if (!st.flags[this.secretKey(sc)]) out.push({ x: sc.x, y: sc.y, key: this.secretKey(sc) });
    for (const l of this.map.lairs ?? []) if (this.lairFull(l)) out.push({ x: l.x, y: l.y, key: this.lairKey(l), lair: true, label: l.label });
    return out;
  }

  /**
   * Après un combat : une bouteille vient d'atteindre le niveau d'une évolution ?
   * Si tout est prêt (Shaker, ingrédients, 2e bouteille), on propose de la faire évoluer tout de suite.
   */
  checkEvolutions() {
    const st = this.game.state;
    for (const c of st.team) {
      const from = c.leveledFrom;
      if (from == null) continue;
      delete c.leveledFrom;
      const reached = recipesFor(st, c).filter((r) => r.level.need > from && r.level.ok);
      if (!reached.length) continue;
      const ready = reached.filter((r) => r.ready);
      if (!ready.length) {
        const r = reached[0];
        const missing = [
          ...(r.shaker ? [] : ['un Shaker']),
          ...r.ingredients.filter((i) => !i.ok).map((i) => i.name),
          ...(r.fusion && !r.fusion.ok ? [r.fusion.unlocked ? `une 2e bouteille ${r.fusion.name}` : 'la fusion (bats Dédé)'] : []),
        ];
        this.say(`${c.name} atteint le niveau ${c.level} : évolution possible en ${reached.map((x) => x.cocktail.name).join(' ou ')} !`,
          `Il manque encore : ${missing.join(', ')}. (Équipe > Shaker)`);
        continue;
      }
      this.say(`Quoi ? ${c.name} frémit... Une évolution approche !`, {
        text: `Faire évoluer ${c.name} au Shaker ?`,
        choice: [...ready.map((r) => `${r.cocktail.name} (${Math.round(r.chance * 100)} %)`), 'Plus tard'],
        onSelect: (i) => {
          if (i >= ready.length) return this.say(`${c.name} attendra. L'évolution reste possible depuis Équipe > Shaker.`);
          this.overlay = new EvolutionScreen(st, c, ready[i]);
        },
      });
    }
  }

  /** Fouiller une cachette : une bouteille (souvent vieillie) en surgit. */
  searchLair(l) {
    const st = this.game.state;
    const [found, empty] = LAIR_TEXT[l.kind] ?? LAIR_TEXT.fut;
    if (!this.lairFull(l)) return this.say(empty);
    if (!st.team.some((c) => c.hp > 0)) return this.say(found, 'Mieux vaut ne pas la déranger sans bouteille en état.');
    const speciesId = pickSpecies({ base: l.pool }, this.weather.kind);
    const aged = l.aged ? l.aged[0] + Math.floor(Math.random() * (l.aged[1] - l.aged[0] + 1)) : 0;
    this.say({
      text: found,
      onDone: () => {
        st.lairs[this.lairKey(l)] = st.clock;
        bump(st, 'lairs');
        sfx('encounter');
        this.startWildBattle(null, { speciesId, aged, asleep: l.kind === 'carcasse' });
      },
    });
  }

  /** PNJ présents selon la progression (champion battu qui s'écarte, personnages qui apparaissent ou partent). */
  buildNpcs() {
    const st = this.game.state;
    return this.map.npcs.map((n) => {
      const beaten = n.kind === 'champion' && st.flags[`beaten_${n.id}`];
      return beaten && n.beatenAt ? { ...n, ...n.beatenAt } : { ...n };
    }).filter((n) => !(n.hideWhenBeaten && st.flags[`beaten_${n.id}`])
      && !(n.showIf && !st.flags[n.showIf]) && !(n.hideIf && st.flags[n.hideIf]) && !(n.kind === 'legend' && st.flags[n.flag]));
  }

  pickKey(p) { return `pick_${this.game.state.mapId}_${p.x}_${p.y}`; }
  secretKey(sc) { return `secret_${this.game.state.mapId}_${sc.x}_${sc.y}`; }

  /** Un objet visible au sol bloque le passage (comme un objet posé dans l'herbe). */
  pickupAt(x, y) { return this.pickups.find((p) => p.x === x && p.y === y); }

  /** Porte verrouillée tant que le drapeau requis n'est pas obtenu. */
  gateAt(x, y) {
    return this.map.gates?.find((g) => g.x === x && g.y === y && !this.game.state.flags[g.flag]);
  }

  say(...msgs) {
    for (const m of msgs) this.dialog.push(typeof m === 'string' ? { text: m } : m);
  }

  /** Vie des PNJ : regard qui se promène et changements d'orientation occasionnels. */
  updateIdle(dt) {
    const talking = this.dialog.length > 0;
    for (const n of this.npcs) {
      if (n.kind === 'trainer' || n.kind === 'ko') continue; // les dresseurs gardent leur champ de vision
      n.idle = (n.idle ?? 2 + Math.random() * 4) - dt;
      if (n.idle > 0) continue;
      n.idle = 2.5 + Math.random() * 5;
      if (talking) continue;
      if (Math.random() < 0.6) n.look = [-1, 0, 0, 1][Math.floor(Math.random() * 4)];
      else if (n.kind !== 'champion') {
        // Regarde ailleurs puis revient vers sa position d'origine
        const home = n.homeDir ?? (n.homeDir = n.dir);
        n.dir = n.dir !== home ? home : ['left', 'right', 'down'][Math.floor(Math.random() * 3)];
        n.look = 0;
      }
    }
  }

  update(dt) {
    this.updateIdle(dt);
    this.updateWeather(dt);
    if (this.valveFx && (this.valveFx.t += dt) > 2.5) this.valveFx = null;
    // Une annonce à la fois : la suivante attend son tour
    const tt = this.toasts[0];
    if (tt) {
      if (tt.t === 0 && tt.sound) sfx(tt.sound);
      tt.t += dt;
      if (tt.t >= toastLife(tt) || (this.toasts.length > 1 && tt.t > 2.2)) this.toasts.shift();
    }
    this.groundFx.update(dt);
    this.updateGoals(dt);
    this.events.update(dt);
    if (!this.busy()) this.grace -= dt;
    this.wildlife.update(dt);
    this.companion.update(dt);
    if (this.engage) {
      this.engage.t += dt;
      if (this.engage.t > 0.6) {
        const w = this.engage.wild;
        this.engage = null;
        this.startWildBattle(w.def, { speciesId: w.speciesId, asleep: w.state === 'sleep', aged: w.aged, wild: w });
      }
      return;
    }
    if (this.overlay) {
      if (input.wasPressed('ok')) sfx('ok'); else if (input.wasPressed('back')) sfx('back');
      this.overlay.update(dt);
      if (this.overlay.closed) { this.overlay = this.overlay.next ?? null; save(this.game.state); }
      return;
    }
    if (this.fade) return this.updateFade(dt);
    if (this.alert) {
      // Un dresseur t'a repéré : point d'exclamation, puis il vient te parler
      this.alert.t += dt;
      if (this.alert.t > 0.7) { const npc = this.alert.npc; this.alert = null; this.challengeTrainer(npc); }
      return;
    }
    if (this.dialog.length) return this.updateDialog();
    if (this.menuOpen) return this.updateMenu();

    const { actions } = this.game.store.getState();
    if (this.player.moving) {
      // Pas en cours : le cœur interpole et signale l'arrivée sur la case
      if (actions.tick(dt)) this.onStep();
      return;
    }

    if (input.wasPressed('back')) { this.menuOpen = true; this.menuIndex = 0; sfx('open'); return; }
    if (input.wasPressed('ok')) return this.interact();

    // Directions combinables (gauche + haut = diagonale), glissement le long des murs, pas de coin
    // coupé : décidé par le cœur (planMove), à partir de ce que la carte répond pour chaque case.
    const held = { x: axisOf(input.isHeld('left'), input.isHeld('right')), y: axisOf(input.isHeld('up'), input.isHeld('down')) };
    const ex = this.game.store.getState().exploration;
    const plan = planMove(this.grid, ex.tile, ex.facing, held);
    if (plan.facing !== ex.facing) actions.face(plan.facing);
    if (plan.type === 'step') this.beginStep(plan.dx, plan.dy);
    else if (plan.type === 'bump') this.bump(plan.at.x, plan.at.y);
  }

  /** Défis du jour et médailles : vérifiés une fois par seconde, annoncés quand le joueur a la main. */
  updateGoals(dt) {
    if ((this.goalTimer -= dt) > 0 || this.dialog.length || this.overlay || this.engage || this.fade) return;
    this.goalTimer = 1;
    const st = this.game.state;
    st.lastSeen = Date.now();
    const news = pollGoals(st);
    if (!news.length) return;
    if (news.length > 2) {
      // Rafale (plusieurs médailles d'un coup) : une seule annonce qui résume, détails dans le Journal
      const titles = news.map((n) => n.title.replace(/^Médaille /, ''));
      this.toast(`${titles.slice(0, 3).join(' · ')}${titles.length > 3 ? ` · et ${titles.length - 3} de plus` : ''}. Détails : Menu > Journal.`, { title: `${news.length} récompenses obtenues !`, gold: true, sound: 'medal' });
    } else for (const n of news) this.toast(n.text, { title: n.title, gold: n.gold, sound: n.sound });
    const pl = this.player;
    this.groundFx.puff('gold', pl.px * TILE + 8, pl.py * TILE + 2, 14);
    save(st);
  }

  /** Vue lecture seule du joueur pour l'ancien code (wildlife, compagnon, rendu) : tout vient du store. */
  playerView() {
    const ex = () => this.game.store.getState().exploration;
    const store = this.game.store;
    return {
      get x() { return ex().tile.x; },
      get y() { return ex().tile.y; },
      get px() { return renderPosition(ex()).x; },
      get py() { return renderPosition(ex()).y; },
      get moving() { return ex().motion !== null; },
      get dir() { return ex().facing; },
      set dir(d) { store.getState().actions.face(d); },
    };
  }

  /** Ce que la carte répond au moteur de grille du cœur. */
  get grid() {
    return this._grid ??= {
      isFree: (x, y) => this.freeTile(x, y),
      contact: (x, y) => {
        if (this.gateAt(x, y)) return 'gate';
        if (this.blocked(x, y) || this.npcAt(x, y) || this.pickupAt(x, y)?.visible) return 'blocked';
        if (this.needsTeam(x, y) || this.wildlife.at(x, y)) return 'trigger';
        return 'free';
      },
    };
  }

  /** Rayon / herbes hautes interdits tant qu'on n'a pas de bouteille. */
  needsTeam(x, y) { return ENCOUNTER_TILES.has(tileAt(this.map, x, y)) && !this.game.state.team.length; }

  /** Case où l'on peut poser le pied sans rien déclencher. */
  freeTile(x, y) {
    return !this.blocked(x, y) && !this.npcAt(x, y) && !this.pickupAt(x, y)?.visible && !this.gateAt(x, y) && !this.wildlife.at(x, y);
  }

  /** Pas validé par le cœur : on l'engage dans le store, le compagnon suit. */
  beginStep(dx, dy) {
    const pl = this.player;
    const ox = pl.x, oy = pl.y;
    const speed = this.game.state.riding ? CART_SPEED : MOVE_SPEED;
    this.game.store.getState().actions.step(dx, dy, speed);
    this.companion.follow(ox, oy, speed / (dx && dy ? Math.SQRT2 : 1));
  }

  /** Contact avec une case qui réagit : passage gardé, rayon interdit, bouteille sauvage. */
  bump(nx, ny) {
    const gate = this.gateAt(nx, ny);
    if (gate) { sfx('deny'); return this.say(gate.msg); }
    if (this.needsTeam(nx, ny)) sfx('deny');
    if (this.needsTeam(nx, ny)) return this.say('Hé ! Ne va pas dans les rayons sans bouteille ! Va voir le Professeur Alambic.');
    const wild = this.wildlife.at(nx, ny);
    if (wild) {
      // On fonce sur une bouteille sauvage : combat (en voiturette, elle s'écarte en catastrophe)
      if (this.game.state.riding || !this.game.state.team.some((c) => c.hp > 0)) {
        wild.emote = { kind: 'sweat', t: 0, life: 1.2 };
        wild.state = 'flee'; wild.timer = 2; wild.threat = this.player;
        return;
      }
      return this.engageWild(wild);
    }
  }

  npcAt(x, y) {
    return this.npcs.find((n) => n.x === x && n.y === y);
  }

  onStep() {
    const { x, y } = this.player;
    const st = this.game.state;
    st.pos = { x, y };
    bump(st, 'steps');
    this.stepFx(x, y);
    const warp = this.map.warps?.[`${x},${y}`];
    if (warp) { this.fade = { t: 0, warp, switched: false }; sfx('door'); return; }
    const spotter = this.trainerSpotting();
    if (spotter) { this.alert = { npc: spotter, t: 0 }; sfx('alert'); }
  }

  /** Petite bouffée sous les pieds : brins d'herbe dans les hautes herbes, éclats sur la glace, poussière dehors. */
  stepFx(x, y) {
    const tile = tileAt(this.map, x, y);
    const px = x * TILE + 8, py = y * TILE + 13;
    this.stepCount = (this.stepCount ?? 0) + 1;
    if (ENCOUNTER_TILES.has(tile)) { this.groundFx.puff('grass', px, py - 2, 4); sfx('grass'); }
    else if (tile === '~') { this.groundFx.puff('ice', px, py, 3); if (this.stepCount % 2) sfx('ice'); }
    else if (this.game.state.riding) this.groundFx.puff('dust', px, py, 3);
    else if (this.map.outdoor && this.stepCount % 2) this.groundFx.puff('dust', px, py, 1);
  }

  /** Fondu au noir entre deux cartes. */
  updateFade(dt) {
    const f = this.fade;
    f.t += dt;
    if (!f.switched && f.t >= 0.25) {
      f.switched = true;
      this.loadMap(f.warp.map, { x: f.warp.x, y: f.warp.y }, f.warp.dir);
      save(this.game.state);
    }
    if (f.t >= 0.5) this.fade = null;
  }

  /**
   * Rencontre sauvage. Tirage pondéré par le taux de capture de base (les communes sortent plus souvent) ;
   * les bouteilles « bonus » de la zone sont en plus, avec un poids réduit, pour garder la répartition d'origine.
   */
  startWildBattle(def, o = {}) {
    const st0 = this.game.state;
    const wild = createCreature(o.speciesId ?? pickSpecies(def, this.weather.kind), o.level ?? wildLevel(st0.mapId));
    const speciesId = wild.speciesId;
    let intro = null;
    // Millésimée : annoncée sur la carte, ou tirée au sort pour les cachettes
    const millesime = o.wild ? !!o.wild.millesime : !o.legend && Math.random() < millesimeChance(st0, speciesId, this.isNight());
    let boost = 1;
    if (o.aged) {
      // Vieillie en fût : un peu plus forte (jusqu'à +30 %), et elle laisse toujours un ingrédient
      boost *= 1 + Math.min(0.3, o.aged / 100);
      wild.aged = o.aged;
      intro = `Un ${wild.name} vieilli ${o.aged} ans surgit !`;
    }
    if (millesime) {
      boost *= MILLESIME_BOOST;
      wild.millesime = true;
      intro = `★ Un ${wild.name} MILLÉSIMÉ${o.aged ? `, vieilli ${o.aged} ans,` : ''} scintille devant toi ! ★`;
      if (!o.wild) sfx('rare');
    }
    if (boost !== 1) {
      wild.boost = boost;
      applyLevel(wild);
      wild.hp = wild.maxHp;
    }
    if (o.legend) intro = o.legend;
    if (o.asleep) {
      wild.status = { id: 'coma_digestif', turns: 2 };
      intro = `${intro ?? `Un ${wild.name} sauvage apparaît !`} Il dort à poings fermés...`;
    }
    const done = (result) => {
      // La bouteille rencontrée quitte la carte (vaincue, capturée) ; si on fuit, elle file aussi
      if (o.wild) { this.wildlife.remove(o.wild); if (result === 'won' || result === 'captured') this.events.onWildDone(o.wild); }
      this.grace = 2.5;
      // La sauvegarde a été remplacée par le report du combat : on relit la version courante.
      const st = this.game.state;
      ensureGoals(st);
      if (result === 'won') bump(st, 'wins');
      if (result === 'captured') {
        bump(st, 'captures');
        if (millesime) { bump(st, 'millesimes'); st.millesimes[speciesId] = true; }
      }
      const chain = chainAfterBattle(st, speciesId, result);
      o.onResult?.(result, st);
      save(st);
      if (result === 'lost') return; // un nouveau monde a pris le relais
      if (chain.n >= 2) {
        this.toast(`Les ${wild.name} millésimés et les ingrédients deviennent plus fréquents.`, { title: `Série ${wild.name} ×${chain.n} !`, sound: 'chain' });
      } else if (chain.broken) this.toast('Ta série est rompue.');
    };
    this.game.startBattle(wild, {
      intro,
      weather: this.weather.kind,
      onEnd: done,
      onWin: () => {
        const st = this.game.state;
        if (!wild.aged && !millesime && Math.random() >= dropChance(st, speciesId)) return;
        const ing = randomIngredient();
        st.items[ing] = (st.items[ing] ?? 0) + 1;
        bump(st, 'drops');
        save(st);
        this.say(`${wild.name} a laissé tomber un ingrédient : ${DB.items[ing].name} !`);
      },
    });
  }

  interact() {
    const [dx, dy] = DIRS[this.player.dir];
    const tx = this.player.x + dx, ty = this.player.y + dy;
    const sign = this.map.signs?.[`${tx},${ty}`];
    if (sign) return this.say(sign);
    const pickup = this.pickupAt(tx, ty);
    if (pickup) return this.takePickup(pickup);
    const secret = this.map.secrets?.find((sc) => sc.x === tx && sc.y === ty);
    if (secret) return this.revealSecret(secret);
    const lair = this.map.lairs?.find((l) => l.x === tx && l.y === ty);
    if (lair) return this.searchLair(lair);
    const valve = this.map.valves?.find((v) => v.x === tx && v.y === ty);
    if (valve) return this.turnValve(valve);
    const c = this.companion;
    if (c.visible && c.x === tx && c.y === ty && !c.moving) {
      c.face(this.player);
      return this.say(...c.talk());
    }
    let npc = this.npcAt(tx, ty);
    // Comptoir : on parle à la personne de l'autre côté
    if (!npc && tileAt(this.map, tx, ty) === 'Q') npc = this.npcAt(tx + dx, ty + dy);
    if (!npc) return;
    if (npc.kind === 'ko') return this.talkKO(npc);
    if (npc.kind === 'trainer') { npc.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[this.player.dir]; return this.challengeTrainer(npc); }
    if (npc.kind === 'shop') return this.talkShop(npc);
    if (npc.kind === 'keygiver') return this.talkKeygiver(npc);
    if (npc.kind === 'cart') return this.say(this.game.state.flags.cartKey
      ? 'Une voiturette du club. Avec ta clé, tu peux conduire la tienne : Menu > Voiturette.'
      : 'Une voiturette de golf. Le jardinier du club a les clés.'); // il reste avachi, mais il parle
    npc.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[this.player.dir];
    if (npc.kind === 'professor') return this.talkProfessor();
    if (npc.kind === 'healer') return this.talkHealer(npc);
    if (npc.kind === 'champion') return this.talkChampion(npc);
    if (npc.kind === 'quest') return this.talkQuest(npc);
    if (npc.kind === 'legend') return this.talkLegend(npc);
    if (npc.kind === 'arcade') return this.say(...npc.lines.slice(0, -1), { text: npc.lines.at(-1), onDone: () => { this.overlay = new MiniGamesScreen(this.game.state, npc.game); } });
    if (npc.lines) this.say(...npc.lines);
  }

  /** Fin du jeu : Temple de la Modération et générique, puis retour au Palais (l'aventure continue). */
  startEnding() {
    const st = this.game.state;
    st.flags.conseil_vaincu = true;
    st.hallOfFame ??= [];
    st.hallOfFame.push({ date: new Date().toISOString().slice(0, 10), team: st.team.map((c) => ({ id: c.speciesId, level: c.level, millesime: !!c.millesime })) });
    save(st);
    sfx('medal');
    this.game.scene = new EndingScene(this.game, () => {
      this.game.scene = this;
      this.loadMap('palais', { x: 11, y: 54 }, 'down');
      playMusic('home');
      this.toast('Le Conseil est devenu le Conseil de la Modération. Ses membres acceptent des revanches, et les champions aussi !', { title: 'Tu es Grand Maître de la Modération', gold: true, sound: 'medal' });
      save(this.game.state);
    });
  }

  /** Bouteille légendaire posée sur la carte : un seul combat ; vaincue ou capturée, elle disparaît. */
  talkLegend(npc) {
    const st = this.game.state;
    if (!st.team.some((c) => c.hp > 0)) return this.say('Tes bouteilles sont trop fatiguées pour l\'affronter. Va d\'abord te reposer.');
    this.say(...npc.lines.slice(0, -1), {
      text: npc.lines.at(-1),
      onDone: () => this.startWildBattle(null, {
        speciesId: npc.speciesId, level: npc.level, legend: `★ ${species(npc.speciesId).name}, la légende, se dresse devant toi ! ★`,
        onResult: (result, s) => {
          if (result === 'won' || result === 'captured') { s.flags[npc.flag] = true; this.npcs = this.buildNpcs(); }
        },
      }),
    });
  }

  /** Ramasser un panier (ou un autre objet) trouvé au sol. */
  takePickup(p) {
    const st = this.game.state;
    if (!p.temp) st.flags[this.pickKey(p)] = true;
    st.items[p.item] = (st.items[p.item] ?? 0) + p.qty;
    this.events.onPickup(p);
    this.pickups = this.pickups.filter((q) => q !== p);
    save(st);
    sfx('pickup');
    this.groundFx.puff('gold', p.x * TILE + 8, p.y * TILE + 6, 8);
    const name = `${DB.items[p.item].name}${p.qty > 1 ? ` ×${p.qty}` : ''}`;
    this.say(p.visible ? `Tu ramasses : ${name} !` : `Il y avait quelque chose de caché ici... Tu trouves : ${name} !`);
  }

  /** Easter egg : texte toujours relisible, cadeau et entrée au carnet la première fois seulement. */
  revealSecret(sc) {
    const st = this.game.state;
    const key = this.secretKey(sc);
    const first = !st.flags[key];
    const msgs = [...sc.lines];
    if (first) {
      st.flags[key] = true;
      sfx('quest');
      if (sc.gift) {
        st.items[sc.gift.item] = (st.items[sc.gift.item] ?? 0) + sc.gift.qty;
        msgs.push(`Tu obtiens : ${DB.items[sc.gift.item].name}${sc.gift.qty > 1 ? ` ×${sc.gift.qty}` : ''} !`);
      }
      const found = Object.keys(st.flags).filter((k) => k.startsWith('secret_')).length;
      if (!st.flags.carnet) {
        st.flags.carnet = true;
        msgs.push("Tu commences un Carnet des curiosités pour noter tes trouvailles. (Sac > Objets clés)");
      }
      msgs.push(`Curiosités trouvées : ${found} / ${SECRET_COUNT}.`);
      save(st);
    }
    this.say(...msgs);
  }

  /** Dresseur K.O. : une conversation différente à chaque fois, puis on boucle. */
  talkKO(npc) {
    const st = this.game.state;
    const key = `talk_${npc.id}`;
    const n = st.flags[key] ?? 0;
    const talk = npc.talks[n % npc.talks.length];
    st.flags[key] = n + 1;
    const msgs = [...talk];
    const g = npc.gift;
    if (g && !st.flags[`gift_${npc.id}`] && n % npc.talks.length === (g.at ?? 1)) {
      st.flags[`gift_${npc.id}`] = true;
      st.items[g.item] = (st.items[g.item] ?? 0) + g.qty;
      msgs.push(`${npc.name} te donne : ${DB.items[g.item].name}${g.qty > 1 ? ` ×${g.qty}` : ''} !`);
    }
    save(st);
    this.say(...msgs);
  }

  /** Dresseur dont le champ de vision croise le joueur (même ligne, rien entre eux). */
  trainerSpotting() {
    const st = this.game.state;
    const { x: px, y: py } = this.player;
    for (const n of this.npcs) {
      if (n.kind !== 'trainer' || st.flags[`beaten_${n.id}`] || n.sight === 0) continue;
      if (n.requires?.some((id) => !st.flags[`beaten_${id}`])) continue;
      const [dx, dy] = DIRS[n.dir];
      // Dans le brouillard, les dresseurs voient moins loin
      const sight = Math.max(1, Math.round((n.sight ?? 4) * (WEATHERS[this.weather.kind]?.sight ?? 1)));
      for (let i = 1; i <= sight; i++) {
        const x = n.x + dx * i, y = n.y + dy * i;
        if (this.blocked(x, y) || (this.npcAt(x, y) && this.npcAt(x, y) !== n)) break;
        if (x === px && y === py) {
          this.player.dir = { up: 'down', down: 'up', left: 'right', right: 'left' }[n.dir];
          return n;
        }
      }
    }
    return null;
  }

  /** Équipe d'un dresseur ; le rival choisit le starter qui contre le tien. */
  trainerTeam(npc, rematch = false) {
    const lv = levelsOf(this.game.state.mapId)[1] + (npc.levelBonus ?? 0) + (rematch ? 4 : 0);
    // Dresseurs ordinaires : une seule bouteille (la plus forte de leur liste, la dernière).
    // Les boss (champions, rival, bras droit marqués boss) gardent une équipe complète.
    if (!npc.rival && !npc.boss) return [createCreature(npc.team.at(-1), lv)];
    if (!npc.rival) {
      // Bonus de stats (npc.boost) : affine la difficulté des grands boss au-delà du niveau maximum
      return npc.team.map((id, i) => {
        const c = createCreature(id, lv - 1 + i);
        if (npc.boost) { c.boost = npc.boost; applyLevel(c); c.hp = c.maxHp; }
        return c;
      });
    }
    const st = this.game.state;
    const counters = DB.npcs.kevin_sans_glacon.starterCounter;
    const mine = st.starterId ?? st.team.find((c) => counters[c.speciesId])?.speciesId ?? 'B13';
    const counter = counters[mine] ?? 'B02';
    // 2e duel : Kévin a fait évoluer son équipe (Cidre Corsé + le cocktail de son starter)
    const evolved = { B13: 'C28', B15: 'C31', B02: 'C05' }[counter] ?? 'C05';
    // Dernier duel (Col des Quatre Vents) : l'équipe complète de Kévin
    const ids = this.game.state.mapId === 'route' ? ['B20', counter] : npc.finalRival ? ['B11', 'B17', 'B10', 'C42', evolved] : ['B17', 'C42', evolved];
    return ids.map((id, i) => createCreature(id, lv - ids.length + 1 + i));
  }

  challengeTrainer(npc) {
    const st = this.game.state;
    if (st.flags[`beaten_${npc.id}`]) return this.offerRematch(npc);
    if (npc.requires?.some((id) => !st.flags[`beaten_${id}`])) return this.say(...npc.requiresMsg);
    if (!st.team.some((c) => c.hp > 0)) return this.say(`${npc.name} : Reviens quand tes bouteilles seront en état.`);
    this.say(...npc.intro.slice(0, -1), {
      text: npc.intro.at(-1),
      onDone: () => this.game.startBattle(this.trainerTeam(npc), {
        trainer: npc.name,
        weather: this.weather.kind,
        onWin: () => {
          // La sauvegarde a été remplacée par le report du combat : on relit la version courante.
          const st = this.game.state;
          st.flags[`beaten_${npc.id}`] = true;
          bump(st, 'trainerWins');
          st.flags[`rematch_${npc.id}`] = st.clock ?? 0;
          for (const g of npc.reward ?? []) st.items[g.item] = (st.items[g.item] ?? 0) + g.qty;
          if (npc.unlocks) st.flags[npc.unlocks] = true;
          if (npc.hideWhenBeaten) this.npcs = this.npcs.filter((n) => n.id !== npc.id);
          if (npc.unlocks) this.npcs = this.buildNpcs();
          save(st);
          const lines = [...npc.win, ...(npc.reward ?? []).map((g) => `Tu reçois ${DB.items[g.item].name} ×${g.qty} !`)];
          // Le Président du Conseil vaincu : direction le Temple de la Modération (fin du jeu)
          if (npc.ending) this.say(...lines, { text: 'Le Conseil des 4 Grammes est vaincu ! Une lumière dorée t\'emporte vers le Temple de la Modération...', onDone: () => this.startEnding() });
          else this.say(...lines);
        },
      }),
    });
  }

  /**
   * Revanche : un dresseur déjà battu accepte un nouveau duel après un moment (10 min de jeu),
   * avec une équipe plus forte. Bon moyen de gagner de l'expérience.
   */
  offerRematch(npc) {
    const st = this.game.state;
    const ready = !npc.rival && !npc.hideWhenBeaten && npc.team && (st.clock ?? 0) - (st.flags[`rematch_${npc.id}`] ?? -1e9) >= REMATCH_DELAY;
    if (!ready) return npc.after && this.say(npc.after);
    if (!st.team.some((c) => c.hp > 0)) return this.say(`${npc.name} : Reviens quand tes bouteilles seront en état.`);
    this.say({
      text: `${npc.name} : Je me suis entraîné depuis la dernière fois. Une revanche ?`,
      choice: ['Revanche !', 'Pas maintenant'],
      onSelect: (i) => {
        if (i) return this.say(`${npc.name} : Quand tu veux.`);
        this.game.startBattle(this.trainerTeam(npc, true), {
          trainer: npc.name,
          weather: this.weather.kind,
          onWin: () => {
            const s2 = this.game.state;
            s2.flags[`rematch_${npc.id}`] = s2.clock ?? 0;
            bump(s2, 'trainerWins');
            const ing = randomIngredient();
            s2.items[ing] = (s2.items[ing] ?? 0) + 1;
            save(s2);
            this.say(`${npc.name} : Toujours aussi fort... Tiens, pour la route.`, `Tu reçois ${DB.items[ing].name} !`);
          },
        });
      },
    });
  }

  /** Vanne de vapeur (Distillerie) : ouvre une grille quelque part. */
  turnValve(v) {
    const st = this.game.state;
    if (st.flags[v.flag]) return this.say('La vanne est grande ouverte. La vapeur siffle dans les tuyaux.');
    st.flags[v.flag] = true;
    save(st);
    this.valveFx = { x: v.x, y: v.y, t: 0 };
    sfx('steam');
    this.say('Tu tournes la lourde vanne de toutes tes forces... PSSSHHH !', v.msg);
  }

  /** Quête annexe : proposer, rappeler, valider. */
  talkQuest(npc) {
    const st = this.game.state;
    const q = QUESTS[npc.quest];
    st.quests ??= {};
    const state = st.quests[npc.quest];
    if (state === 'done') return this.say(q.after);
    if (!state) {
      st.quests[npc.quest] = 'active';
      save(st);
      this.toast(`${q.title} (Menu > Journal)`, { title: 'Nouvelle quête', sound: 'quest' });
      return this.say(...q.intro);
    }
    if (!q.done(st)) return this.say(q.remind, `(${q.progress(st)})`);
    for (const n of q.needs ?? []) st.items[n.item] -= n.qty;
    for (const r of q.reward) st.items[r.item] = (st.items[r.item] ?? 0) + r.qty;
    st.quests[npc.quest] = 'done';
    save(st);
    this.toast(q.title, { title: 'Quête terminée !', gold: true, sound: 'medal' });
    this.say(...q.thanks, ...q.reward.map((r) => `Tu reçois ${rewardText(r)} !`));
  }

  /** Épicier de nuit : 1 Panier contre 2 ingrédients au hasard. */
  talkShop(npc) {
    const st = this.game.state;
    if (!(st.items.panier > 0)) return this.say(`${npc.name} : Je fais des échanges : 1 Panier contre 2 ingrédients. Reviens avec un Panier !`);
    this.say(`${npc.name} : Bonjour ! Je t'échange 2 ingrédients surprise contre 1 Panier. Ça marche ?`, {
      text: `Échanger 1 Panier ? (tu en as ${st.items.panier})`,
      choice: ['Oui, échanger', 'Non merci'],
      onSelect: (i) => {
        if (i !== 0) return this.say(`${npc.name} : Pas de souci, repasse quand tu veux.`);
        st.items.panier--;
        const got = [randomIngredient(), randomIngredient()];
        for (const g of got) st.items[g] = (st.items[g] ?? 0) + 1;
        save(st);
        this.say(`Tu reçois : ${got.map((g) => DB.items[g].name).join(' et ')} !`, `${npc.name} : Parfait pour le Shaker, ça.`);
      },
    });
  }

  /** PNJ qui remet un objet clé (ici : la clé de voiturette du golf). */
  talkKeygiver(npc) {
    const st = this.game.state;
    if (st.flags.cartKey) return this.say(npc.after);
    st.flags.cartKey = true;
    save(st);
    this.say(...npc.lines, 'Tu obtiens la Clé de voiturette ! (Menu > Voiturette pour monter ou descendre)');
  }

  talkChampion(npc) {
    const st = this.game.state;
    const data = { ...DB.npcs[npc.id], name: DB.npcs[npc.id]?.name ?? npc.name };
    if (st.flags[`beaten_${npc.id}`]) return st.flags.beaten_champion_zone_5 ? this.championRematch(npc, data) : this.say(npc.after);
    if (!st.team.some((c) => c.hp > 0)) return this.say(`${data.name} : Reviens avec une équipe en forme !`);
    if (npc.requires?.some((id) => !st.flags[`beaten_${id}`])) return this.say(...npc.requiresMsg);
    this.say(...npc.intro.slice(0, -1), {
      text: npc.intro.at(-1),
      onDone: () => {
        const team = championTeam(data, npc.pool, levelsOf(this.game.state.mapId)[1] + (CHAMPION_LEVEL_BONUS[npc.id] ?? 2));
        this.game.startBattle(team, {
          trainer: data.name,
          weather: this.weather.kind,
          onWin: () => { bump(this.game.state, 'trainerWins'); this.rewardChampion(npc, data); },
        });
      },
    });
  }

  /**
   * Après le Béret d'Or : chaque champion accepte une revanche, plus forte à chaque victoire
   * (niveau 40, puis +5, jusqu'à 90), avec de belles récompenses. Une revanche toutes les 10 min de jeu.
   */
  championRematch(npc, data) {
    const st = this.game.state;
    const n = st.flags[`champ_rev_${npc.id}`] ?? 0;
    const last = st.flags[`champ_rev_t_${npc.id}`] ?? -1e9;
    if (n && (st.clock ?? 0) - last < REMATCH_DELAY) return this.say(`${data.name} : Laisse-moi souffler ! Reviens un peu plus tard, je prépare une équipe encore plus forte.`);
    if (!st.team.some((c) => c.hp > 0)) return this.say(`${data.name} : Reviens avec une équipe en forme !`);
    const { level, boost, label } = rematchStrength(n);
    this.say({
      text: `${data.name} : Te revoilà, titulaire du Béret d'Or ! Une revanche au sommet ? (équipe ${label})`,
      choice: ['Revanche !', 'Pas maintenant'],
      onSelect: (i) => {
        if (i) return this.say(`${data.name} : Quand tu veux. Je ne bouge pas d'ici.`);
        const team = championTeam(data, npc.pool, level);
        const pool = (npc.pool ?? DB.zones[data.location?.zoneId]?.bottleIds ?? ['B10']).filter((id) => species(id)?.rarityId !== 'legendaire');
        while (team.length < 3 && pool.length) team.unshift(createCreature(pool[Math.floor(Math.random() * pool.length)], level - 1));
        if (boost > 1) for (const c of team) { c.boost = boost; applyLevel(c); c.hp = c.maxHp; }
        this.game.startBattle(team, {
          trainer: data.name,
          weather: this.weather.kind,
          onWin: () => {
            const s2 = this.game.state;
            s2.flags[`champ_rev_${npc.id}`] = n + 1;
            s2.flags[`champ_rev_t_${npc.id}`] = s2.clock ?? 0;
            bump(s2, 'trainerWins');
            const reward = [{ item: 'hyper_caddie', qty: 2 }, { item: 'chariot_dore', qty: 1 }, ...((n + 1) % 3 === 0 ? [{ item: 'shaker_barman', qty: 1 }] : [])];
            for (const r of reward) s2.items[r.item] = (s2.items[r.item] ?? 0) + r.qty;
            save(s2);
            this.say(`${data.name} : Encore battu... Tu es vraiment au sommet. La prochaine fois, je reviens plus fort (${rematchStrength(n + 1).label}) !`,
              ...reward.map((r) => `Tu reçois ${DB.items[r.item].name} ×${r.qty} !`));
          },
        });
      },
    });
  }

  rewardChampion(npc, data) {
    const st = this.game.state;
    st.flags[`beaten_${npc.id}`] = true;
    if (data.badgeId && !st.badges.includes(data.badgeId)) st.badges.push(data.badgeId);
    if (npc.unlocks) st.flags[npc.unlocks] = true;
    const gifts = data.gives?.items ?? [];
    for (const g of gifts) st.items[g.itemId] = (st.items[g.itemId] ?? 0) + g.qty;
    // Le champion s'écarte du passage
    const live = this.npcs.find((n) => n.id === npc.id);
    if (live && npc.beatenAt) Object.assign(live, npc.beatenAt);
    this.npcs = this.buildNpcs();
    save(st);
    this.say(
      ...npc.win,
      ...(data.badgeId ? [`Tu obtiens le badge ${data.badgeId} !`] : []),
      ...gifts.map((g) => `Tu reçois ${DB.items[g.itemId].name} ×${g.qty} !`),
      ...(npc.unlocks === 'fusion' ? ['Tu peux maintenant FUSIONNER deux bouteilles au Shaker ! (Équipe > Shaker)'] : []),
      ...(npc.unlocks === 'distillerie_liberee' ? ['La Distillerie est libérée ! Le maître distillateur t\'attend dans la salle centrale.'] : []),
    );
  }

  talkProfessor() {
    const st = this.game.state;
    const prof = DB.npcs.professeur_alambic;
    if (st.team.length) {
      return this.say(`${prof.name} : Alors, ce TeilleDex se remplit ? Les rayons du Supermarché sont au nord.`);
    }
    const starters = DB.config.starters;
    this.say(
      `${prof.name} : Ah, te voilà${st.playerName ? `, ${st.playerName}` : ''} ! Mes mains tremblent trop pour secouer un shaker...`,
      'Choisis ta première bouteille :',
      {
        text: 'Laquelle prends-tu ?',
        choice: starters.map((id) => `${species(id).name} (${profileName(species(id).profileId)})`),
        onSelect: (i) => {
          const id = starters[i];
          st.team.push(createCreature(id));
          st.starterId = id;
          for (const g of prof.gives.items) st.items[g.itemId] = (st.items[g.itemId] ?? 0) + g.qty;
          st.flags.teilledex = true;
          st.dex[id] = 'captured';
          save(st);
          this.say(
            `Tu as reçu ${species(id).name} !`,
            `Tu reçois aussi ${prof.gives.items.map((g) => `${DB.items[g.itemId].name} ×${g.qty}`).join(', ')} et le TeilleDex.`,
            `${prof.name} : Va remplir le TeilleDex dans les rayons au nord !`,
          );
        },
      },
    );
  }

  talkHealer(npc) {
    const st = this.game.state;
    st.team.forEach(healFull);
    sfx('heal');
    st.lastHeal = { mapId: st.mapId, pos: { ...(this.map.heal ?? this.map.start) } };
    st.healers ??= [];
    if (!st.healers.includes(st.mapId)) st.healers.push(st.mapId);
    save(st);
    const line = npc?.line ?? {
      caviste: "Caviste : Tiens, une carafe d'eau fraîche de la cave. Tes bouteilles sont comme neuves.",
      pharmacienne: 'Pharmacienne : Vitamine C, grand verre d\'eau, et au lit ! ... Bon, tes bouteilles sont reposées.',
    }[npc?.id] ?? "Patronne : Un grand verre d'eau pour tout le monde ! Ton équipe est requinquée.";
    this.say(line, '(Partie sauvegardée.)');
    this.offerShuttle();
  }

  /**
   * Navette de nuit : depuis un soigneur, retour direct vers un autre soigneur déjà visité.
   * (Le monde est grand ; et on ne conduit pas après avoir bu.)
   */
  offerShuttle() {
    const st = this.game.state;
    const dests = (st.healers ?? []).filter((id) => id !== st.mapId && MAPS[id]);
    if (!dests.length) return;
    this.say({
      text: 'La navette de nuit passe devant la porte. Tu la prends ?',
      choice: [...dests.map((id) => MAPS[id].name), 'Non, je reste'],
      onSelect: (i) => {
        if (i >= dests.length) return;
        const m = MAPS[dests[i]];
        const p = m.heal ?? m.start;
        this.fade = { t: 0, warp: { map: dests[i], x: p.x, y: p.y + 1 <= m.rows.length - 1 && !isSolid(m, p.x, p.y + 1) ? p.y + 1 : p.y, dir: 'down' }, switched: false };
      },
    });
  }

  updateDialog() {
    const d = this.dialog[0];
    if (d.choice) {
      this.choiceIndex = moveIndex(input, this.choiceIndex, d.choice.length);
      if (input.wasPressed('ok')) {
        if (!dialogAdvance(d.text)) return;
        sfx('ok');
        this.dialog.shift();
        const i = this.choiceIndex;
        this.choiceIndex = 0;
        d.onSelect(i);
      }
      return;
    }
    if (input.wasPressed('ok') || input.wasPressed('back')) {
      if (!dialogAdvance(d.text)) return; // premier appui : le texte s'affiche en entier
      this.dialog.shift();
      d.onDone?.();
    }
  }

  updateMenu() {
    const opts = this.menuOptions();
    this.menuIndex = moveIndex(input, this.menuIndex, opts.length);
    if (input.wasPressed('back')) { this.menuOpen = false; sfx('back'); return; }
    if (!input.wasPressed('ok')) return;
    sfx('ok');
    const st = this.game.state;
    switch (opts[this.menuIndex]) {
      case 'Équipe': this.overlay = new TeamScreen(st); break;
      case 'Sac': {
        const bag = new BagScreen(st, { mode: 'world', onOpenDex: () => (bag.next = new DexScreen(st)) });
        this.overlay = bag;
        break;
      }
      case 'TeilleDex': this.overlay = new DexScreen(st); break;
      case 'Cave': this.overlay = new CaveScreen(st); break;
      case 'Voiturette':
      case 'Descendre':
        if (st.riding) { st.riding = false; this.say('Tu gares la voiturette et continues à pied.'); }
        else if (!this.map.outdoor) this.say("Pas de voiturette ici, c'est un intérieur !");
        else { st.riding = true; this.say('Tu montes dans la voiturette. Ceinture, eau gazeuse, c\'est parti !'); }
        break;
      case 'Carte': this.overlay = new WorldMapScreen(st, this.map, this.player); break;
      case 'Journal': this.overlay = new JournalScreen(st); break;
      case 'Mini-jeux': this.overlay = new MiniGamesScreen(st); break;
      case 'Réglages': this.overlay = new SoundScreen(this.game); break;
      case 'Commandes': this.overlay = new CommandsScreen(); break;
      case 'Sauver':
        save(st);
        this.say('Partie sauvegardée.');
        break;
      default:
        break;
    }
    this.menuOpen = false;
  }

  menuOptions() {
    const st = this.game.state;
    return ['Équipe', 'Sac', ...(st.flags.teilledex ? ['TeilleDex'] : []), 'Journal', 'Carte',
      ...(st.flags.cartKey ? [st.riding ? 'Descendre' : 'Voiturette'] : []), 'Cave', 'Mini-jeux', 'Réglages', 'Commandes', 'Sauver', 'Fermer'];
  }

  /** En 3D : ce qui reste dessiné à plat par-dessus la scène (bulles, indices, étincelles, vannes). */
  drawOverlays3d(ctx, three, t) {
    const st = this.game.state;
    for (const l of this.map.lairs ?? []) if (this.lairFull(l)) { const p = three.project(l.x + 0.5, l.y + 0.5, 0.9); drawLairHint(ctx, l, p.x - 8, p.y, t); }
    for (const v of this.map.valves ?? []) { const p = three.project(v.x + 0.5, v.y + 0.5, 1.0); drawValve(ctx, p.x - 8, p.y - 8, !!st.flags[v.flag], t, this.valveFx?.x === v.x && this.valveFx?.y === v.y ? this.valveFx.t : null); }
    for (const w of this.wildlife.list) {
      if (w.millesime) {
        const s = w.phase ?? 0;
        for (let i = 0; i < 3; i++) {
          const a = s * 2.2 + (i * Math.PI * 2) / 3, k = 0.5 + 0.5 * Math.sin(s * 5 + i * 2);
          const p = three.project(w.px + 0.5 + Math.cos(a) * 0.45, w.py + 0.5 + Math.sin(a) * 0.3, 0.45);
          drawSpark(ctx, p.x, p.y, 1 + k * 1.6, i % 2 ? '#fff6c8' : '#ffd76a');
        }
      }
      if (w.emote) { const p = three.project(w.px + 0.5, w.py + 0.5, 1.15); drawEmote(ctx, w.emote, p.x, p.y); }
    }
    const c = this.companion;
    if (c?.visible && c.emote) { const p = three.project(c.px + 0.5, c.py + 0.5, 1.1); drawEmote(ctx, c.emote, p.x, p.y); }
  }

  draw(ctx, t) {
    const pl = this.player;
    // Caméra centrée sur le joueur, mais sans dépasser les bords de la carte
    const clampCam = (v, size, view) => (size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, v)));
    const camX = Math.round(clampCam(pl.px * TILE - W / 2 + TILE / 2, this.map.rows[0].length * TILE, W));
    const camY = Math.round(clampCam(pl.py * TILE - H / 2 + TILE / 2, this.map.rows.length * TILE, H));
    const st = this.game.state;
    const wz = this.weather;
    const three = this.game.view3d ? this.game.three : null;
    const in3d = !!three?.render(this, t);
    this.game.rendered3d = in3d;
    if (in3d) this.drawOverlays3d(ctx, three, t);
    else {
    drawMap(ctx, this.map, camX, camY, W, H, t);
    // Glace : apparaît et fond en fondu avec le changement de météo
    const iceK = WEATHERS[wz.kind]?.freezes ? wz.fade : WEATHERS[wz.prev]?.freezes ? 1 - wz.fade : 0;
    drawIce(ctx, this.map, camX, camY, t, iceK);
    for (const l of this.map.lairs ?? []) if (this.lairFull(l)) drawLairHint(ctx, l, l.x * TILE - camX, l.y * TILE - camY, t);
    // Distillerie : grilles fermées et roues des vannes
    for (const gt of this.map.gates ?? []) if (gt.grille) drawGrille(ctx, gt.x * TILE - camX, gt.y * TILE - camY, !st.flags[gt.flag], t);
    for (const v of this.map.valves ?? []) drawValve(ctx, v.x * TILE - camX, v.y * TILE - camY, !!st.flags[v.flag], t, this.valveFx?.x === v.x && this.valveFx?.y === v.y ? this.valveFx.t : null);

    // Culling : seuls les PNJ et objets dans le champ (avec une marge pour les grands sprites) sont dessinés
    const onScreen = (o) => o.x * TILE - camX > -40 && o.x * TILE - camX < W + 40 && o.y * TILE - camY > -48 && o.y * TILE - camY < H + 24;
    // Tri par profondeur : ceux du bas passent devant
    const actors = [
      ...this.npcs.filter(onScreen).map((n) => ({
        y: n.y,
        draw: () => (n.kind === 'legend' ? drawCritter(ctx, n.speciesId, n.x * TILE - camX, n.y * TILE - camY, { hop: Math.abs(Math.sin(t / 500)) * 1.5, millesime: true })
          : n.kind === 'cart' ? drawGolfCart(ctx, n.x * TILE - camX, n.y * TILE - camY, n.dir, t)
          : n.kind === 'ko'
          ? drawKnockedOut(ctx, n.x * TILE - camX, n.y * TILE - camY, n.style, n.dir, t + n.x * 997)
          : drawCharacter(ctx, n.x * TILE - camX, n.y * TILE - camY, n.style ?? n.id, n.dir, 0, t + n.x * 997, n.look ?? 0)),
      })),
      ...this.pickups.filter(onScreen).map((p) => ({ y: p.y - 0.1, draw: () => drawPickup(ctx, p, p.x * TILE - camX, p.y * TILE - camY, t) })),
      ...this.wildlife.actors(ctx, camX, camY, t),
      ...[this.companion.actor(ctx, camX, camY, t)].filter(Boolean),
      { y: pl.py, draw: () => (this.game.state.riding
        ? drawGolfCart(ctx, pl.px * TILE - camX, pl.py * TILE - camY, pl.dir, t, 'player', pl.moving)
        : drawCharacter(ctx, pl.px * TILE - camX, pl.py * TILE - camY, 'player', pl.dir, pl.moving ? t / 75 + 0.01 : 0, t)) },
    ];
    actors.sort((a, b) => a.y - b.y).forEach((a) => a.draw());
    this.groundFx.draw(ctx, camX, camY);
    }
    // Lumière du moment, puis petites particules d'ambiance par-dessus
    const phase = this.phase;
    if (this.hasDaylight) {
      if (!in3d) drawDaylight(ctx, phase, pl.px * TILE - camX + 8, pl.py * TILE - camY + 6);
      drawAmbient(ctx, 'pollen', t, camX, camY, (1 - phase.night) * (wz.kind ? 0.4 : 1));
      drawAmbient(ctx, 'lucioles', t, camX, camY, phase.night);
    } else if (this.map.night) drawAmbient(ctx, 'lucioles', t, camX, camY, 0.6);
    else if (!this.map.outdoor && !this.map.disco) drawAmbient(ctx, 'poussiere', t, camX, camY, this.map.dark ? 0.5 : 1);
    if (!in3d) {
    if (this.map.dark) drawDarkness(ctx, this.map, camX, camY, pl.px * TILE - camX + 8, pl.py * TILE - camY + 6, W, H, t);
    if (this.map.night) drawNight(ctx, this.map, camX, camY, pl.px * TILE - camX + 8, pl.py * TILE - camY + 6, W, H, t);
    if (this.map.disco) drawDisco(ctx, this.map, camX, camY, W, H, t);
    }
    if (wz.prev && wz.fade < 1) drawWeather(ctx, wz.prev, t, 1 - wz.fade, { camX, camY });
    drawWeather(ctx, wz.kind, t, wz.fade, { camX, camY });
    if (!in3d) drawLabels(ctx, this.map, camX, camY); // enseignes et néons au-dessus de l'éclairage
    if (in3d && this.alert) { const a = three.project(this.alert.npc.x + 0.5, this.alert.npc.y + 0.5, 2.0); drawAlert(ctx, a.x, a.y, this.alert.t); }
    else if (this.alert) drawAlert(ctx, this.alert.npc.x * TILE - camX + 8, this.alert.npc.y * TILE - camY - 10, this.alert.t);

    vignette(ctx, this.map.outdoor ? 0.35 : 0.5);
    // Le nom du lieu s'affiche en entrant, puis s'estompe
    if (this.nameShown == null || this.nameFor !== this.map) { this.nameShown = t; this.nameFor = this.map; }
    const age = (t - this.nameShown) / 1000;
    if (age < 4 || this.menuOpen) nameplate(ctx, this.map.name, this.menuOpen ? 1 : Math.min(1, Math.max(0, 4 - age)));
    if (!this.menuOpen && wz.kind) drawWeatherChip(ctx, wz.kind);
    if (!this.menuOpen && this.hasDaylight) drawDayChip(ctx, phase, wz.kind ? 23 : 6);
    if (this.toasts[0] && !this.overlay) drawToast(ctx, this.toasts[0]);
    const chain = st.chain;
    if (chain?.n >= 2 && !this.dialog.length && !this.menuOpen) drawChainChip(ctx, (DB.bottles[chain.id] ?? DB.cocktails[chain.id])?.name ?? '', chain.n, t);
    if (!this.dialog.length && !this.menuOpen && !this.overlay && !this.engage && !this.fade) {
      const target = objectiveTarget(st);
      const tile = guideTile(st.mapId, this.player, target);
      const project = in3d ? (tx, ty, h) => three.project(tx + 0.5, ty + 0.5, h) : (tx, ty) => ({ x: tx * TILE - camX + 8, y: ty * TILE - camY });
      const me = in3d ? three.project(pl.px + 0.5, pl.py + 0.5, 1) : { x: pl.px * TILE - camX + 8, y: pl.py * TILE - camY + 4 };
      drawGuide(ctx, target, tile, project, me, t);
      const ep = this.events.pointer();
      if (ep) drawPointer(ctx, project(ep.x, ep.y, 1.2), me, t, '#7ae08a');
    }
    if (!this.overlay) this.events.draw(ctx, t);
    if (this.engage) {
      // Transition vers le combat : deux éclairs, puis des lames qui se referment en quinconce
      const e = this.engage.t;
      if (e < 0.3) {
        const fl = Math.max(0, Math.sin((e / 0.3) * Math.PI * 2));
        ctx.fillStyle = `rgba(255,255,255,${0.55 * fl})`;
        ctx.fillRect(0, 0, W, H);
      }
      const k = Math.min(1, Math.max(0, (e - 0.3) / 0.27));
      const ease = k * k * (3 - 2 * k);
      ctx.fillStyle = '#0c0809';
      const BANDS = 8, bh = H / BANDS;
      for (let i = 0; i < BANDS; i++) {
        const w = W * ease;
        ctx.fillRect(i % 2 ? W - w : 0, i * bh, w, bh + 0.5);
      }
    }

    if (this.menuOpen) {
      const icons = { 'Équipe': 'users', Sac: 'backpack', TeilleDex: 'book-open', Carte: 'eye', Journal: 'star', Voiturette: 'key-round', Descendre: 'footprints', Cave: 'archive', 'Mini-jeux': 'martini', 'Réglages': 'volume-2', Commandes: 'arrow-up-down', Sauver: 'save', Fermer: 'x' };
      this.drawPauseMenu(ctx, this.menuOptions().map((label) => ({ label, icon: icons[label] })));
    }
    const d = this.dialog[0];
    if (d) {
      dialogBox(ctx, d.text);
      if (d.choice) {
        ctx.font = '600 7.6px Inter, system-ui, sans-serif';
        const cw = Math.min(196, Math.max(84, ...d.choice.map((c) => ctx.measureText(c).width + 24)));
        menu(ctx, W - 6 - cw, H - 68 - d.choice.length * 13 - 8, cw, d.choice, this.choiceIndex);
      }
    }
    this.overlay?.draw(ctx, t);
    if (this.fade) {
      ctx.fillStyle = `rgba(10,6,10,${Math.sin((this.fade.t / 0.5) * Math.PI)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /** Menu pause (maquette Figma « 02 · Exploration — menu ») : en-tête joueur + liste d'actions. */
  drawPauseMenu(ctx, options) {
    const st = this.game.state;
    ctx.fillStyle = 'rgba(15,12,18,.4)';
    ctx.fillRect(0, 0, W, H);
    const x = W - 108, y = 8, w = 100, lineH = 14.5;
    const h = 38 + options.length * lineH + 4;
    glass(ctx, x, y, w, h, 5);
    text(ctx, st.playerName || 'Dresseur', x + 9, y + 7, C.text, 9, 700, SERIF);
    const badges = st.badges?.length ?? 0;
    text(ctx, `${badges} badge${badges > 1 ? 's' : ''} · ${st.team.length} en équipe`, x + 9, y + 19.5, C.muted, 5.8, 500);
    ctx.fillStyle = C.line; ctx.fillRect(x + 7, y + 31, w - 14, 0.6);
    options.forEach((o, i) => {
      const ly = y + 35 + i * lineH, sel = i === this.menuIndex;
      if (sel) selection(ctx, x + 3, ly, w - 6, lineH - 1);
      drawIcon(ctx, o.icon, x + 10, ly + 2.8, 8.5, sel ? C.gold : C.muted);
      text(ctx, o.label, x + 24, ly + 3, sel ? C.text : C.text2, 7.5, sel ? 600 : 500);
    });
  }
}

/** Objet au sol : visible = icône posée qui brille ; caché = simple scintillement de temps en temps. */
function drawPickup(ctx, p, x, y, t) {
  const phase = ((t / 1000) + (p.x * 0.37 + p.y * 0.61)) % 3;
  if (p.visible) {
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 13.5, 5, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    drawItemIcon(ctx, DB.items[p.item], x + 8, y + 8 + Math.sin(t / 400) * 0.5, 12);
  }
  // Étincelle (plus discrète pour les objets cachés)
  if (phase < 0.6) {
    const k = phase / 0.6, a = Math.sin(k * Math.PI);
    const sx = x + (p.visible ? 12 : 8), sy = y + (p.visible ? 3 : 8);
    ctx.save();
    ctx.globalAlpha = p.visible ? a : a * 0.85;
    ctx.fillStyle = '#fffbe0';
    const r = (p.visible ? 3 : 2.4) * a;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.25, sy - r * 0.25); ctx.lineTo(sx + r, sy); ctx.lineTo(sx + r * 0.25, sy + r * 0.25);
    ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.25, sy + r * 0.25); ctx.lineTo(sx - r, sy); ctx.lineTo(sx - r * 0.25, sy - r * 0.25);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

/** Grille de cuverie : barreaux d'acier (relevée quand la vanne est ouverte : seul le rail reste). */
function drawGrille(ctx, x, y, closed, t) {
  if (!closed) return;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x, y + 13, 16, 3);
  const g = ctx.createLinearGradient(x, 0, x + 16, 0);
  g.addColorStop(0, '#4a4a52'); g.addColorStop(0.5, '#9a9aa4'); g.addColorStop(1, '#4a4a52');
  ctx.fillStyle = '#2a2a30'; ctx.fillRect(x, y - 6, 16, 2.4); ctx.fillRect(x, y + 12, 16, 2);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = g; ctx.fillRect(x + 1 + i * 3.4, y - 5, 1.6, 18); }
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y - 6, 16, 0.6);
  ctx.restore();
}

/** Roue de vanne : rouge fermée, verte ouverte ; elle tourne et crache de la vapeur quand on l'ouvre. */
function drawValve(ctx, x, y, open, t, fxT) {
  ctx.save();
  ctx.translate(x + 8, y + 8);
  const spin = fxT != null ? Math.min(1, fxT / 0.8) * Math.PI * 3 : 0;
  ctx.rotate(spin + (open ? Math.PI / 4 : 0));
  ctx.strokeStyle = open ? '#3a9a5a' : '#c0392b'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 5, Math.sin(a) * 5); ctx.stroke(); }
  ctx.fillStyle = '#d8d8de'; ctx.beginPath(); ctx.arc(0, 0, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (fxT != null) {
    // Jet de vapeur
    for (let i = 0; i < 8; i++) {
      const k = ((fxT * 1.4) + i / 8) % 1;
      ctx.fillStyle = `rgba(240,240,245,${0.5 * (1 - k) * Math.max(0, 1 - fxT / 2.5)})`;
      ctx.beginPath(); ctx.arc(x + 8 + Math.sin(i * 2.3) * 4 * k, y + 2 - k * 18, 1.5 + k * 4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (!open) {
    // Petit filet de vapeur qui fuit : indice de vanne à tourner
    const k = (t / 1300 + x * 0.01) % 1;
    ctx.fillStyle = `rgba(235,235,240,${0.3 * (1 - k)})`;
    ctx.beginPath(); ctx.arc(x + 13 + k * 2, y + 6 - k * 8, 0.8 + k * 2, 0, Math.PI * 2); ctx.fill();
  }
}

const toastLife = (tt) => (tt.title ? 4.4 : 3.6);

/** Petit message non bloquant (le compagnon flaire quelque chose, la météo change…) ; avec titre : annonce. */
function drawToast(ctx, tt) {
  const life = toastLife(tt);
  const a = Math.min(1, tt.t * 5, (life - tt.t) * 2);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = '500 7px Inter, sans-serif';
  const lines = wrapLines(ctx, tt.text, 220);
  let w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16;
  if (tt.title) { ctx.font = '700 7.5px Inter, sans-serif'; w = Math.max(w, ctx.measureText(tt.title).width + (tt.gold ? 30 : 16)); }
  const head = tt.title ? 11 : 0;
  const h = lines.length * 9 + 7 + head;
  const pop = 1 - Math.min(1, tt.t * 5);
  const x = (W - w) / 2, y = 40 - pop * 6;
  glass(ctx, x, y, w, h, 4);
  if (tt.gold) {
    // Liseré doré et reflet qui passe
    ctx.strokeStyle = 'rgba(255,214,110,0.9)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.roundRect(x + 0.4, y + 0.4, w - 0.8, h - 0.8, 4); ctx.stroke();
    const sx = x + ((tt.t * 0.6) % 1) * (w + 30) - 15;
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.clip();
    const g = ctx.createLinearGradient(sx - 10, 0, sx + 10, 0);
    g.addColorStop(0, 'rgba(255,230,160,0)'); g.addColorStop(0.5, 'rgba(255,230,160,0.22)'); g.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - 10, y, 20, h);
    ctx.restore();
  }
  if (tt.title) {
    const tx = x + 8 + (tt.gold ? 9 : 0);
    if (tt.gold) star(ctx, x + 11, y + 8.5, 3.4, '#ffd76a');
    text(ctx, tt.title, tx, y + 4, C.gold, 7.5, 700);
  }
  lines.forEach((l, i) => text(ctx, l, x + 8, y + 4 + head + i * 9, CREAM, 7, 500));
  ctx.restore();
}

function star(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.fill();
}

/** Série en cours, en bas à gauche : donne envie d'en enchaîner « encore une ». */
function drawChainChip(ctx, name, n, t) {
  ctx.save();
  const label = `Série ${name} ×${n}`;
  ctx.font = '700 7px Inter, sans-serif';
  const w = ctx.measureText(label).width + 22;
  const x = 6, y = H - 37;
  glass(ctx, x, y, w, 14, 3);
  star(ctx, x + 9, y + 7, 3 + Math.sin(t / 220) * 0.5, '#ffd76a');
  text(ctx, label, x + 16, y + 3.5, '#ffe9b8', 7, 700);
  ctx.restore();
}

function wrapLines(ctx, str, maxW) {
  const out = []; let line = "";
  for (const word of str.split(" ")) {
    const tryL = line ? line + " " + word : word;
    if (ctx.measureText(tryL).width > maxW && line) { out.push(line); line = word; } else line = tryL;
  }
  if (line) out.push(line);
  return out;
}

/** Bulle « ! » au-dessus d'un dresseur qui t'a repéré. */
function drawAlert(ctx, x, y, t) {
  const pop = Math.min(1, t * 6);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pop, pop);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#2b1d14';
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.roundRect(-4.5, -6, 9, 10, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d63a3a';
  ctx.fillRect(-0.9, -4.2, 1.8, 4.5);
  ctx.fillRect(-0.9, 1.2, 1.8, 1.6);
  ctx.restore();
}
