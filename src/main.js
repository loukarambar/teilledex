import { loadData, DB, species } from './data.js';
import { input } from './input.js';
import { W, H, text, glass, menu, moveIndex, vignette, SERIF } from './ui.js';
import { sfx, toggleMute, isMuted } from './sfx.js';
import { dailyStatus, medalCount, medalTotal } from './goals.js';
import { WorldScene } from './world.js';
import { BattleScene, weatherModifier } from './battle.js';
import { newState, load, save, backupSave, backupInfo, restoreBackup } from './state.js';
import { createCreature } from './creature.js';
import { asGameData, createGameStore, healed } from '../build/core/index.js';
import { MAPS } from './maps.js';
import { playMusic, toggleMusic, isMusicOff } from './audio.js';
import { loadIcons } from './icons.js';
import { setDeviceScale, warmSprites, atlasPages } from './spritecache.js';
import { uploadAtlas } from './glassfx.js';
import { World3D } from './world3d.js';
import { IntroScene, ProfIntroScene } from './intro.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const canvas3d = document.getElementById('game3d');

// Le jeu est pensé en 320×240 « logiques », mais rendu en haute définition :
// le canvas réel est agrandi (taille affichée × densité d'écran) et tout est mis à l'échelle.
let RENDER_SCALE = 1;
function resizeCanvas() {
  const cssWidth = canvas.getBoundingClientRect().width || W * 3;
  RENDER_SCALE = Math.max(1, Math.min(8, (cssWidth * (window.devicePixelRatio || 1)) / W));
  canvas.width = Math.round(W * RENDER_SCALE);
  canvas.height = Math.round(H * RENDER_SCALE);
  setDeviceScale(RENDER_SCALE); // l'atlas de sprites suit la résolution réelle
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

class TitleScene {
  constructor(game) {
    this.game = game;
    this.saved = load();
    this.hasSave = !!this.saved;
    this.backup = backupInfo();
    this.options = [...(this.hasSave ? ['Continuer'] : []), 'Nouvelle partie', ...(this.backup ? ['Partie précédente'] : [])];
    this.index = 0;
    this.confirm = null; // confirmation avant d'écraser une partie
  }
  update() {
    if (this.confirm) return this.updateConfirm();
    this.index = moveIndex(input, this.index, this.options.length);
    if (!input.wasPressed('ok')) return;
    sfx('open');
    const choice = this.options[this.index];
    if (choice === 'Continuer') { this.game.state = load(); this.game.goWorld(); return; }
    if (choice === 'Nouvelle partie') {
      if (this.hasSave) { this.confirm = { index: 0 }; return; } // une partie existe : on demande d'abord
      return this.startNew();
    }
    if (choice === 'Partie précédente') {
      // Échange avec la partie actuelle : rien n'est jamais perdu
      if (restoreBackup()) { sfx('ok'); this.game.scene = new TitleScene(this.game); }
    }
  }
  updateConfirm() {
    this.confirm.index = moveIndex(input, this.confirm.index, 2);
    if (input.wasPressed('back')) { this.confirm = null; sfx('back'); return; }
    if (!input.wasPressed('ok')) return;
    if (this.confirm.index === 0) { this.confirm = null; sfx('back'); return; }
    this.startNew();
  }
  startNew() {
    // L'ancienne partie est mise de côté (récupérable depuis l'écran titre), puis le Professeur se présente
    backupSave(); this.game.state = newState();
    this.game.scene = new ProfIntroScene(this.game, () => this.game.goWorld());
  }
  draw(ctx, t) {
    // Fond : comptoir de bar dans la pénombre, bokeh chaud, rangée de bouteilles en contre-jour
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1c1418'); g.addColorStop(0.62, '#2a1c1c'); g.addColorStop(1, '#120c0e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 24; i++) {
      const x = ((i * 73) % W) + Math.sin(t / 3000 + i) * 6, y = 20 + ((i * 41) % 110), r = 6 + (i % 5) * 4;
      const bg = ctx.createRadialGradient(x, y, 0, x, y, r);
      const col = i % 3 ? '255,190,110' : '255,140,90';
      bg.addColorStop(0, `rgba(${col},${0.18 + Math.sin(t / 900 + i) * 0.06})`); bg.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = bg; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Silhouettes de bouteilles sur l'étagère
    const shelfY = 168;
    ctx.fillStyle = '#0c0809';
    for (let i = 0; i < 16; i++) {
      const x = 8 + i * 20 + (i % 3) * 2, h = 30 + ((i * 37) % 22), w = 8 + (i % 3) * 2;
      ctx.beginPath();
      ctx.moveTo(x, shelfY); ctx.lineTo(x, shelfY - h * 0.6);
      ctx.quadraticCurveTo(x, shelfY - h * 0.75, x + w * 0.35, shelfY - h * 0.8); ctx.lineTo(x + w * 0.35, shelfY - h);
      ctx.lineTo(x + w * 0.65, shelfY - h); ctx.lineTo(x + w * 0.65, shelfY - h * 0.8);
      ctx.quadraticCurveTo(x + w, shelfY - h * 0.75, x + w, shelfY - h * 0.6); ctx.lineTo(x + w, shelfY);
      ctx.fill();
      // reflet sur le verre
      ctx.fillStyle = 'rgba(255,200,130,.12)'; ctx.fillRect(x + 1.2, shelfY - h * 0.55, 1, h * 0.45); ctx.fillStyle = '#0c0809';
    }
    const shelf = ctx.createLinearGradient(0, shelfY, 0, shelfY + 8);
    shelf.addColorStop(0, '#4a3020'); shelf.addColorStop(1, '#2a1a12');
    ctx.fillStyle = shelf; ctx.fillRect(0, shelfY, W, 8);
    // Logo
    const ty = 58 + Math.sin(t / 1400) * 1.5;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(217,181,106,.6)'; ctx.shadowBlur = 14;
    ctx.font = `800 34px ${SERIF}`;
    const lg = ctx.createLinearGradient(0, ty - 30, 0, ty + 4);
    lg.addColorStop(0, '#f6e2b0'); lg.addColorStop(0.55, '#d9b56a'); lg.addColorStop(1, '#9a7032');
    ctx.fillStyle = lg;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(DB.config.gameTitle, W / 2, ty);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(217,181,106,.6)';
    ctx.fillRect(W / 2 - 60, ty + 9, 120, 0.6);
    ctx.font = `500 7.5px ${SERIF}`;
    ctx.fillStyle = 'rgba(243,234,216,.75)';
    ctx.fillText('Attrapez-les toutes — avec modération', W / 2, ty + 21);
    ctx.restore();
    menu(ctx, W / 2 - 58, 104, 116, this.options, this.index, 14);
    // Résumé de la partie en cours : donne envie de reprendre
    const sv = this.saved;
    if (sv?.team?.length) {
      const total = Object.keys(DB.bottles).length + Object.keys(DB.cocktails).length;
      const dex = Object.values(sv.dex ?? {}).filter((v) => v === 'captured').length;
      const mins = Math.floor((sv.clock ?? 0) / 60);
      const time = mins >= 60 ? `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')}` : `${mins} min`;
      const left = dailyStatus(sv).filter((c) => !c.done).length;
      glass(ctx, W / 2 - 104, 180, 208, 31, 4);
      ctx.save(); ctx.textAlign = 'center';
      ctx.font = `600 7px ${SERIF}`; ctx.fillStyle = '#f6e2b0'; ctx.textBaseline = 'top';
      ctx.fillText(`${sv.playerName ? `${sv.playerName} · ` : ''}${MAPS[sv.mapId]?.name ?? ''} · ${time} de jeu`, W / 2, 185);
      ctx.font = '500 6px Inter, sans-serif'; ctx.fillStyle = 'rgba(243,234,216,.8)';
      ctx.fillText(`Badges ${sv.badges?.length ?? 0}/5 · TeilleDex ${dex}/${total} · Médailles ${medalCount(sv)}/${medalTotal()}`, W / 2, 194.5);
      ctx.fillStyle = left ? '#ffd76a' : 'rgba(160,220,170,.9)';
      ctx.fillText(left ? `${left} défi${left > 1 ? 's' : ''} du jour t'atten${left > 1 ? 'dent' : 'd'}` : 'Défis du jour terminés. Bravo !', W / 2, 202.5);
      ctx.restore();
    }
    text(ctx, `M : tout le son ${isMuted() ? 'coupé' : 'activé'} · N : musiques ${isMusicOff() ? 'coupées' : 'activées'}`, W - 128, H - 11, 'rgba(243,234,216,.4)', 5.5, 500);
    vignette(ctx, 0.55);
    text(ctx, 'L\'abus d\'alcool est dangereux pour la santé.', 8, H - 11, 'rgba(243,234,216,.3)', 5.5, 500);
    if (this.confirm) this.drawConfirm(ctx);
  }
  drawConfirm(ctx) {
    ctx.fillStyle = 'rgba(8,5,7,.7)'; ctx.fillRect(0, 0, W, H);
    glass(ctx, 40, 62, W - 80, 104, 6);
    const sv = this.saved;
    text(ctx, 'Commencer une nouvelle partie ?', 52, 72, '#f6e2b0', 9, 700, SERIF);
    const mins = Math.floor((sv.clock ?? 0) / 60);
    const who = sv.playerName ? `${sv.playerName} · ` : '';
    text(ctx, `Ta partie actuelle (${who}${sv.badges?.length ?? 0} badge${(sv.badges?.length ?? 0) > 1 ? 's' : ''}, ${mins} min de jeu)`, 52, 88, 'rgba(243,234,216,.85)', 6.5, 600);
    text(ctx, 'sera mise de côté : tu pourras la récupérer depuis l\'écran titre', 52, 97, 'rgba(243,234,216,.85)', 6.5, 600);
    text(ctx, '(« Partie précédente »), tant que tu ne recommences pas encore.', 52, 106, 'rgba(243,234,216,.6)', 6, 500);
    menu(ctx, W / 2 - 70, 120, 140, ['Non, garder ma partie', 'Oui, recommencer'], this.confirm.index, 14);
  }
}

/**
 * Outil de test : ouvrir le jeu avec ?donner=B01,C05,B09 ajoute ces bouteilles/cocktails
 * à l'équipe (ou à la cave si elle est pleine). Ne s'applique qu'une fois par chargement de page.
 */
let testGiven = false;
function giveTestCreatures(state) {
  if (testGiven) return;
  testGiven = true;
  const ids = (new URLSearchParams(location.search).get('donner') ?? '')
    .split(',').map((s) => s.trim().toUpperCase()).filter((id) => species(id));
  if (!ids.length) return;
  for (const id of ids) {
    const c = createCreature(id, 30); // bouteilles de test : niveau 30 pour essayer les évolutions
    if (state.team.length < DB.config.teamSize) state.team.push(c); else state.box.push(c);
    state.dex[id] = 'captured';
  }
  state.flags.teilledex = true;
  save(state);
  console.info(`[test] Ajouté : ${ids.join(', ')}`);
}

/**
 * Compte complet : ouvrir le jeu avec ?complet donne toutes les bouteilles et tous les cocktails
 * (niveau 50, TeilleDex rempli), des objets en quantité, et termine les chapitres 1 à 3
 * (dresseurs et champions battus, badges, Fusion débloquée). La suite commence au Quai des Chais.
 * Ne s'applique qu'une fois par sauvegarde ; les bouteilles déjà possédées sont gardées.
 */
const FULL_ACCESS_MAPS = ['bourg', 'supermarche', 'route', 'vignoble', 'cave', 'halles', 'ruelle', 'bar'];
const FULL_LEVEL = 50;
function giveFullAccess(state) {
  if (!new URLSearchParams(location.search).has('complet') || state.flags.compteComplet) return;
  const owned = new Set([...state.team, ...state.box].map((c) => c.speciesId));
  for (const id of [...Object.keys(DB.bottles), ...Object.keys(DB.cocktails)]) {
    state.dex[id] = 'captured';
    if (owned.has(id)) continue;
    const c = createCreature(id, FULL_LEVEL);
    if (state.team.length < DB.config.teamSize) state.team.push(c); else state.box.push(c);
  }
  state.starterId ??= state.team[0]?.speciesId;
  // Objets : de quoi capturer, soigner et fusionner sans compter
  for (const [id, it] of Object.entries(DB.items)) {
    const qty = { caddie: 50, soin: 30, ingredient: 20, shaker: 5 }[it.category] ?? 10;
    state.items[id] = Math.max(state.items[id] ?? 0, qty);
  }
  // Chapitres 1 à 3 terminés
  for (const mapId of FULL_ACCESS_MAPS) {
    for (const n of MAPS[mapId]?.npcs ?? []) {
      if (n.kind !== 'trainer' && n.kind !== 'champion') continue;
      state.flags[`beaten_${n.id}`] = true;
      if (n.unlocks) state.flags[n.unlocks] = true;
      const badge = n.kind === 'champion' && DB.npcs[n.id]?.badgeId;
      if (badge && !state.badges.includes(badge)) state.badges.push(badge);
    }
    state.flags[`visited_${mapId}`] = true;
  }
  Object.assign(state.flags, { teilledex: true, carnet: true, compteComplet: true });
  save(state);
  console.info(`[complet] ${state.team.length + state.box.length} créatures, badges : ${state.badges.join(', ')}`);
}

const game = {
  /** Store du cœur (core/store.ts) : seule source de vérité. Créé après le chargement des données. */
  store: null,
  // Compatibilité : l'ancien code lit et écrit encore `game.state` (= la sauvegarde du store).
  get state() { return this.store?.getState().save ?? null; },
  set state(s) { this.store.getState().actions.setSave(s); },
  scene: null,
  world: null,
  goWorld() {
    giveTestCreatures(this.state);
    giveFullAccess(this.state);
    this.world = new WorldScene(this);
    this.scene = this.world;
    playMusic('home');
  },
  /** opts.trainer : nom du dresseur ; opts.onWin : appelé après une victoire, de retour sur la carte. */
  startBattle(enemy, opts = {}) {
    preloadBattle(this.state, enemy);
    playMusic('fight', { restart: true });
    const foes = Array.isArray(enemy) ? enemy : [enemy];
    const { actions } = this.store.getState();
    actions.startBattle({
      kind: opts.trainer ? 'trainer' : 'wild',
      trainerName: opts.trainer ?? null,
      foes,
      weather: weatherModifier(opts.weather),
      intro: opts.intro ?? null,
    });
    this.scene = new BattleScene(this, (result) => {
      opts.onEnd?.(result);
      if (result === 'lost') {
        // Défaite : retour au dernier lieu de soin, équipe soignée.
        const st = this.state;
        const heal = st.lastHeal ?? { mapId: 'bourg', pos: MAPS.bourg.heal };
        actions.setSave({ ...st, team: st.team.map(healed), mapId: heal.mapId, pos: { ...heal.pos } });
        save(this.state);
        this.goWorld();
        return;
      }
      save(this.state);
      this.scene = this.world;
      playMusic('home');
      if (result === 'won') opts.onWin?.();
      this.world.checkEvolutions?.(); // une bouteille a atteint le niveau d'évolution ?
    }, opts);
  },
};

/**
 * Préchargement strict avant un combat : rastérise dans l'atlas les sprites des deux camps aux tailles
 * du combat (adversaire 60, joueur 78, plus la taille du menu Équipe) et envoie les pages au GPU,
 * pour qu'aucune frame du combat ne paie un dessin vectoriel ou un envoi de texture.
 */
function preloadBattle(state, enemy) {
  const foes = (Array.isArray(enemy) ? enemy : [enemy]).map((c) => c.speciesId);
  warmSprites(foes, [60]);
  warmSprites(state.team.map((c) => c.speciesId), [78, 60]);
  uploadAtlas(atlasPages());
}

// En quittant ou en changeant d'onglet : on enregistre l'heure (gains hors connexion) et la partie
function saveOnLeave() {
  if (!game.world || game.scene !== game.world || !game.state?.team.length) return;
  game.state.lastSeen = Date.now();
  save(game.state);
}
window.addEventListener('pagehide', saveOnLeave);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveOnLeave(); });

// Accès de débogage depuis la console du navigateur (window.teilledex.state, .scene…)
window.teilledex = game;

// ---------- Boucle : mise à jour à pas fixe, rendu une fois par frame ----------
// La logique avance par pas de 1/120 s, quel que soit l'écran (60, 120 ou 144 Hz) : résultat identique
// partout, et au moins un pas par image affichée sur les écrans à 120 Hz. Le rendu ne modifie rien.
const STEP = 1 / 120;
const MAX_STEPS = 12; // au-delà (onglet en arrière-plan, gros à-coup), on abandonne le retard
let last = performance.now();
let acc = 0;

function update(dt) {
  input.poll(); // manettes
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < MAX_STEPS) {
    if (input.wasPressed('fast')) {
      game.fastBattles = !game.fastBattles;
      try { localStorage.setItem('teilledex.rapide', game.fastBattles ? '1' : '0'); } catch { /* rien */ }
      sfx('ok');
      if (game.scene === game.world) game.world.toast(game.fastBattles ? 'Combats accélérés ×2 (touche F)' : 'Combats à vitesse normale (touche F)');
    }
    if (input.wasPressed('view')) {
      game.view3d = !game.view3d;
      try { localStorage.setItem('teilledex.vue', game.view3d ? '3d' : '2d'); } catch { /* rien */ }
      if (game.scene === game.world) game.world.toast(game.view3d ? 'Vue 3D (touche V)' : 'Vue 2D (touche V)');
    }
    if (input.wasPressed('music')) {
      const off = toggleMusic();
      if (game.scene === game.world) game.world.toast(off ? 'Musiques coupées (touche N)' : 'Musiques activées (touche N)');
    }
    if (input.wasPressed('mute')) {
      const m = toggleMute();
      if (game.scene === game.world) game.world.toast(m ? 'Son coupé (touche M)' : 'Son activé (touche M)');
    }
    game.scene.update(STEP);
    input.endFrame(); // un appui n'est vu que par un seul pas de mise à jour
    // Combats accélérés : un pas de plus (sans appui clavier) pour tout faire tourner deux fois plus vite
    if (game.fastBattles && game.scene instanceof BattleScene) game.scene.update(STEP);
    acc -= STEP;
    steps++;
  }
  if (steps === MAX_STEPS) acc = 0;
}

function render(now) {
  ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, W, H);
  game.rendered3d = false;
  game.scene.draw(ctx, now);
  const vis = game.rendered3d ? 'visible' : 'hidden';
  if (canvas3d.style.visibility !== vis) canvas3d.style.visibility = vis;
  if (game.fastBattles && game.scene instanceof BattleScene) {
    ctx.save();
    glass(ctx, 166, 4, 44, 13, 3);
    text(ctx, '▶▶ ×2  (F)', 172, 7.3, '#ffd76a', 6.5, 800);
    ctx.restore();
  }
  stats.draw(ctx, now);
}

// Compteur d'images : ouvrir le jeu avec ?fps
const stats = {
  on: new URLSearchParams(location.search).has('fps'),
  frames: 0, since: performance.now(), fps: 0, worst: 0, cost: 0,
  sample(frameMs, costMs) {
    this.frames++; this.worst = Math.max(this.worst, frameMs); this.cost = Math.max(this.cost, costMs);
  },
  draw(c, now) {
    if (!this.on) return;
    if (now - this.since >= 500) {
      this.fps = (this.frames * 1000) / (now - this.since);
      this.label = `${this.fps.toFixed(0)} FPS · pire ${this.worst.toFixed(1)} ms · calcul ${this.cost.toFixed(1)} ms`;
      this.frames = 0; this.since = now; this.worst = 0; this.cost = 0;
    }
    c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(2, 2, 120, 10);
    text(c, this.label ?? '…', 5, 3.5, this.fps >= 58 || !this.fps ? '#9be09b' : '#f0b060', 5.5, 600);
  },
};

// Filet de sécurité : une erreur dans une scène ne fige plus le jeu. On la note, on sauvegarde,
// on referme l'écran fautif si possible, et on prévient le joueur sans l'interrompre.
const crash = { count: 0, streak: 0, notice: 0 };
function recover(err, where) {
  crash.count++; crash.streak++;
  if (crash.streak === 1 || crash.count < 5) console.error(`[TeilleDex] erreur (${where}) :`, err);
  try { if (game.state?.team?.length && game.world) save(game.state); } catch { /* rien */ }
  if (crash.notice <= 0) crash.notice = 4;
  // Un menu ou un écran par-dessus la carte : on le referme
  if (game.scene === game.world && game.world?.overlay) { game.world.overlay = null; crash.streak = 0; return; }
  // Une scène qui échoue en boucle (combat, intro…) : retour au monde, ou à l'écran titre
  if (crash.streak > 30) {
    crash.streak = 0;
    if (game.world && game.scene !== game.world) { game.scene = game.world; playMusic('home'); }
    else if (!game.world) game.scene = new TitleScene(game);
  }
}

function drawCrashNotice() {
  if (crash.notice <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, crash.notice);
  glass(ctx, W / 2 - 110, 6, 220, 16, 4);
  text(ctx, 'Un petit souci est survenu : ta partie a été sauvegardée.', W / 2 - 102, 10, '#ffd7a0', 6.2, 700);
  ctx.restore();
}

function frame(now) {
  requestAnimationFrame(frame); // toujours programmer l'image suivante, quoi qu'il arrive
  const elapsed = now - last;
  last = now;
  const t0 = performance.now();
  let ok = true;
  try { update(Math.min(0.1, elapsed / 1000)); } catch (err) { ok = false; input.endFrame(); recover(err, 'mise à jour'); acc = 0; }
  try { render(now); } catch (err) { ok = false; ctx.reset?.(); recover(err, 'affichage'); } // reset : annule les save() restés ouverts
  if (ok) crash.streak = 0;
  if (crash.notice > 0) {
    crash.notice -= Math.min(0.1, elapsed / 1000);
    try { ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0); drawCrashNotice(); } catch { /* rien */ }
  }
  stats.sample(elapsed, performance.now() - t0);
}

// Polices préchargées aussi : pas de saut de mise en page au premier texte affiché
Promise.all([loadData(), loadIcons(), document.fonts?.ready.catch(() => {})])
  .then(([db]) => {
    // Les JSON sont validés une fois ici : le cœur ne manipule ensuite que des données typées.
    game.store = createGameStore(asGameData(db), newState(), (Math.random() * 2 ** 32) >>> 0);
    // Vue 3D (three.js) : par défaut, sauf ?2d ou choix mémorisé ; la 2D reste disponible (touche V)
    let pref = null;
    try { pref = localStorage.getItem('teilledex.vue'); } catch { /* rien */ }
    game.view3d = !new URLSearchParams(location.search).has('2d') && pref !== '2d';
    try { game.fastBattles = localStorage.getItem('teilledex.rapide') === '1'; } catch { game.fastBattles = false; }
    try { game.three = new World3D(canvas3d); } catch (e) { console.warn('[3D] indisponible :', e); game.three = null; game.view3d = false; }
    // Cinématique d'ouverture (sauf ?nointro), puis l'écran titre
    const toTitle = () => { game.scene = new TitleScene(game); };
    game.scene = new URLSearchParams(location.search).has('nointro') ? new TitleScene(game) : new IntroScene(game, toTitle);
    requestAnimationFrame(frame);
  })
  .catch((err) => {
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'Erreur de chargement des données :', 8, 8, '#f66');
    text(ctx, String(err.message), 8, 20, '#f66');
    text(ctx, 'Lance un serveur local (voir README).', 8, 40, '#ccc');
    console.error(err);
  });
