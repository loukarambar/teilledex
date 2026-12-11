// Événements en direct : toutes les quelques minutes de jeu, quelque chose se passe sur la carte
// (heure dorée, ruée sauvage, pluie de paniers, chasse au trésor, bouteille rare errante).
// Ils cassent la routine et donnent une bonne raison de rester « encore cinq minutes ».
import { W, glass, text, GOLD, CREAM } from './ui.js';
import { isSolid } from './maps.js';
import { sfx } from './sfx.js';

// Modificateurs de l'événement en cours, lus par goals.js et wildlife.js
let mods = {};
export const eventMod = (name, fallback = 1) => mods[name] ?? fallback;

const EVENTS = [
  { id: 'heure_doree', title: 'Heure dorée', text: 'Les bouteilles millésimées sont 4 fois plus fréquentes !', dur: 120, mods: { millesime: 4 }, wild: true },
  { id: 'ruee', title: 'Ruée sauvage', text: 'Deux fois plus de bouteilles sauvages, et chacune laisse un ingrédient !', dur: 120, mods: { crowd: 2, drop: 1 }, wild: true },
  { id: 'pluie', title: 'Pluie de paniers', text: 'Des paniers sont tombés tout autour de toi : ramasse-les vite !', dur: 60, local: true },
  { id: 'tresor', title: 'Chasse au trésor', text: 'Un trésor est caché non loin : suis la flèche verte !', dur: 150, local: true },
  { id: 'errante', title: 'Bouteille errante', text: 'Une bouteille très rare rôde sur cette carte. Trouve-la avant qu\'elle ne file !', dur: 150, local: true, wild: true },
];
const RARES = ['B10', 'B07', 'B08', 'B11', 'B16', 'B04', 'B19'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);

export class LiveEvents {
  constructor(scene) {
    this.scene = scene;
    this.next = rnd(90, 150); // le premier arrive vite
    this.active = null;
  }

  get hasWild() { return Object.keys(this.scene.wildlife?.habitats ?? {}).length > 0; }

  /** Appelé à chaque pas de jeu ; le compte à rebours n'avance que pendant qu'on explore. */
  update(dt) {
    const sc = this.scene;
    if (sc.busy()) return;
    if (this.active) {
      this.active.left -= dt;
      if (this.active.left <= 0) this.end('L\'événement est terminé. Le prochain ne tardera pas...');
      return;
    }
    if (!sc.game.state.team.length) return;
    this.next -= dt;
    if (this.next > 0) return;
    const pool = EVENTS.filter((e) => (!e.wild || this.hasWild) && e.id !== this.lastId);
    if (!pool.length) { this.next = 60; return; }
    this.start(pick(pool));
  }

  start(def) {
    const sc = this.scene;
    this.active = { def, left: def.dur, mapId: sc.game.state.mapId };
    this.lastId = def.id;
    mods = def.mods ?? {};
    if (def.id === 'pluie') this.rainBaskets();
    if (def.id === 'tresor' && !this.hideTreasure()) { this.active = null; this.next = 30; return; }
    if (def.id === 'errante') this.releaseRare();
    sfx('rare');
    sc.toast(def.text, { title: `Événement : ${def.title} !`, gold: true });
  }

  end(msg) {
    const sc = this.scene;
    if (!this.active) return;
    sc.pickups = sc.pickups.filter((p) => !p.temp);
    if (this.active.rare) sc.wildlife.remove(this.active.rare);
    this.active = null; mods = {};
    this.next = rnd(150, 270);
    if (msg) sc.toast(msg);
  }

  /** Changement de carte : les événements liés à un lieu s'arrêtent, les autres continuent. */
  onMapChange() {
    if (this.active?.def.local) this.end(null);
    else if (this.active?.def.wild && !this.hasWild) { /* l'effet reprendra en sortant */ }
  }

  /** Une bouteille rare de l'événement a été vaincue ou capturée. */
  onWildDone(w) {
    if (this.active?.rare && this.active.rare === w) {
      this.active.rare = null;
      this.end('Bien joué ! La bouteille errante ne rôdera plus.');
    }
  }

  freeTiles(minD, maxD) {
    const sc = this.scene, pl = sc.player, map = sc.map, out = [];
    for (let y = 1; y < map.rows.length - 1; y++) for (let x = 1; x < map.rows[0].length - 1; x++) {
      const d = Math.abs(x - pl.x) + Math.abs(y - pl.y);
      if (d < minD || d > maxD || isSolid(map, x, y) || sc.npcAt(x, y) || sc.pickupAt(x, y)) continue;
      if (map.warps?.[`${x},${y}`] || (map.pickups ?? []).some((p) => p.x === x && p.y === y)) continue;
      out.push([x, y]);
    }
    return out;
  }

  /** Cases que l'on peut atteindre à pied depuis le joueur (pour ne rien cacher derrière un mur). */
  reachable(limit = 40) {
    const sc = this.scene, map = sc.map, seen = new Set(), q = [[sc.player.x, sc.player.y, 0]];
    while (q.length) {
      const [x, y, d] = q.shift();
      const k = `${x},${y}`;
      if (seen.has(k) || d > limit || isSolid(map, x, y)) continue;
      seen.add(k);
      q.push([x + 1, y, d + 1], [x - 1, y, d + 1], [x, y + 1, d + 1], [x, y - 1, d + 1]);
    }
    return seen;
  }

  rainBaskets() {
    const sc = this.scene, ok = this.reachable(12);
    const tiles = this.freeTiles(2, 8).filter(([x, y]) => ok.has(`${x},${y}`));
    const loot = [['panier', 2], ['panier', 2], ['super_caddie', 1], ['panier', 3], ['super_caddie', 2], ['hyper_caddie', 1], ['glacon', 2]];
    for (let i = 0; i < 7 && tiles.length; i++) {
      const [x, y] = tiles.splice(Math.floor(Math.random() * tiles.length), 1)[0];
      const [item, qty] = loot[i];
      sc.pickups.push({ x, y, item, qty, visible: true, temp: true });
    }
  }

  hideTreasure() {
    const sc = this.scene, ok = this.reachable(40);
    const tiles = this.freeTiles(10, 26).filter(([x, y]) => ok.has(`${x},${y}`));
    if (!tiles.length) return false;
    const [x, y] = pick(tiles);
    const loot = pick([['chariot_dore', 1], ['hyper_caddie', 3], ['shaker_inox', 1], ['grand_verre_eau', 4]]);
    const p = { x, y, item: loot[0], qty: loot[1], visible: false, temp: true, treasure: true };
    sc.pickups.push(p);
    this.active.treasure = p;
    return true;
  }

  releaseRare() {
    const sc = this.scene, w = sc.wildlife;
    const h = pick(Object.values(w.habitats));
    w.spawn(h, false, { speciesId: pick(RARES), millesime: Math.random() < 0.5 });
    this.active.rare = w.list.at(-1);
  }

  /** Ramassage d'un objet d'événement : le trésor termine la chasse. */
  onPickup(p) {
    if (p.treasure && this.active?.treasure === p) { this.active.treasure = null; sfx('medal'); this.end('Trésor trouvé ! La chasse est terminée.'); }
  }

  /** Case à montrer avec la flèche verte (trésor ou bouteille errante). */
  pointer() {
    const a = this.active;
    if (!a) return null;
    if (a.treasure) return { x: a.treasure.x, y: a.treasure.y };
    if (a.rare && this.scene.wildlife.list.includes(a.rare)) return { x: Math.round(a.rare.px), y: Math.round(a.rare.py) };
    return null;
  }

  /** Bandeau de l'événement en cours, en haut au centre. */
  draw(ctx, t) {
    const a = this.active;
    if (!a) return;
    const s = Math.max(0, Math.ceil(a.left));
    const label = `★ ${a.def.title}  ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    ctx.save();
    ctx.font = '800 7px Inter, sans-serif';
    const w = ctx.measureText(label).width + 18;
    const x = (W - w) / 2, y = 5;
    glass(ctx, x, y, w, 15, 4);
    ctx.fillStyle = `rgba(255,214,106,${0.25 + 0.15 * Math.sin(t / 250)})`;
    ctx.fillRect(x + 2, y + 12, (w - 4) * (a.left / a.def.dur), 1.5);
    text(ctx, label, x + 9, y + 3.6, a.left < 15 && Math.floor(t / 250) % 2 ? CREAM : GOLD, 7, 800);
    ctx.restore();
  }
}
