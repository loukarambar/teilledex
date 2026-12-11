// Écrans d'inventaire plein écran : Sac, TeilleDex, Équipe, Cave.
// Chaque écran expose update(dt), draw(ctx, t) et passe `closed = true` quand on le quitte.
import { DB, species } from './data.js';
import { input } from './input.js';
import { isMusicOff, toggleMusic } from './audio.js';
import { isMuted, toggleMute } from './sfx.js';
import { W, H, C, box, text, wrap, hpBar, bar, chip, selection, keyHints, SERIF, GOLD, CREAM } from './ui.js';
import { drawIcon } from './icons.js';
import { drawCreatureSprite } from './sprites.js';
import { drawBasket } from './basket.js';
import { isKO, profileName, xpToNext, evolutionLevel } from './creature.js';
import { EvolutionScreen } from './evolution.js';
import { QUESTS, mainObjective, rewardText } from './quests.js';
import { MAPS, SECRET_COUNT } from './maps.js';
import { recipesFor, bestShaker } from './shaker.js';
import { drawItemArt } from './itemart.js';
import { sfx } from './sfx.js';
import { dailyStatus, medalStatus, medalCount, medalTotal, rewardLabel, tierName, tierReward, ensureGoals } from './goals.js';

const INK = C.text;
const MUTED = C.muted;
const ACCENT = C.gold;

// Teintes de profil plus profondes, façon étiquettes de spiritueux
export const PROFILE_COLORS = {
  bulles_soif: '#b8892a', sec_frappe: '#3f6e95', sucre_anis: '#9a8526',
  fut_tourbe: '#7a4422', terroir_raisin: '#7a2236',
};

// ---------- Briques communes ----------

export function backdrop(ctx, title, icon, t) {
  // Fond uni très sombre, halo doré qui respire lentement derrière le titre
  ctx.fillStyle = C.base;
  ctx.fillRect(0, 0, W, H);
  const halo = ctx.createRadialGradient(40, -20, 4, 40, -20, 200);
  halo.addColorStop(0, `rgba(226,190,114,${0.11 + Math.sin(t / 2000) * 0.02})`);
  halo.addColorStop(1, 'rgba(226,190,114,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  drawIcon(ctx, icon, 10, 8, 10, C.gold);
  text(ctx, title, 25, 5.5, C.text, 12, 700, SERIF);
  ctx.fillStyle = C.line;
  ctx.fillRect(10, 24, W - 20, 0.6);
}

/** Légende des commandes en bas d'écran, sous forme de touches. */
export function footer(ctx, hint) {
  keyHints(ctx, hint, 10, H - 12);
}

/** Onglets horizontaux (gauche/droite pour changer). */
function tabs(ctx, list, index, x, y) {
  let cx = x;
  list.forEach((tab, i) => {
    const sel = i === index;
    ctx.font = `${sel ? 700 : 500} 7px Inter, system-ui, sans-serif`;
    const w = ctx.measureText(tab.label).width + (tab.icon ? 22 : 12);
    ctx.fillStyle = sel ? 'rgba(226,190,114,.16)' : C.raised;
    ctx.beginPath(); ctx.roundRect(cx, y, w, 13, 3); ctx.fill();
    if (sel) { ctx.strokeStyle = C.gold; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.roundRect(cx + 0.35, y + 0.35, w - 0.7, 12.3, 3); ctx.stroke(); }
    if (tab.icon) drawIcon(ctx, tab.icon, cx + 5, y + 2.5, 8, sel ? C.gold : C.muted);
    text(ctx, tab.label, cx + (tab.icon ? 16 : 6), y + 3, sel ? C.text : C.text2, 7, sel ? 700 : 500);
    cx += w + 4;
  });
}

/** Liste avec défilement : renvoie la première ligne visible. */
function scrollStart(index, count, visible) {
  return Math.max(0, Math.min(index - Math.floor(visible / 2), count - visible));
}

function listRow(ctx, x, y, w, h, selected) {
  if (selected) selection(ctx, x, y, w, h);
}

function scrollbar(ctx, x, y, h, start, visible, count) {
  if (count <= visible) return;
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  ctx.beginPath(); ctx.roundRect(x, y, 3, h, 1.5); ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.beginPath(); ctx.roundRect(x, y + (h * start) / count, 3, Math.max(8, (h * visible) / count), 1.5); ctx.fill();
}

function pill(ctx, label, x, y, color) {
  return chip(ctx, label, x, y, color, C.text, 5.2);
}

function statBars(ctx, stats, x, y, w) {
  const labels = DB.config.statLabels;
  ['hp', 'atk', 'def', 'spd'].forEach((k, i) => {
    const ly = y + i * 11;
    text(ctx, labels[k].replace(/ \(.*\)/, ''), x, ly, MUTED, 6.5, 700);
    text(ctx, String(stats[k]), x + 42, ly, INK, 6.5, 700);
    bar(ctx, x + 58, ly + 1.5, w - 58, Math.min(1, stats[k] / 200), C.gold, 4.5);
  });
}

function paragraph(ctx, str, x, y, w, size = 6.8, color = INK, maxLines = 5) {
  const lines = wrap(ctx, str, w, size).slice(0, maxLines);
  lines.forEach((l, i) => text(ctx, l, x, y + i * (size + 2.4), color, size, 500));
  return y + lines.length * (size + 2.4);
}

function rarityStars(ctx, rarityId, x, y) {
  const n = DB.rarities[rarityId]?.order ?? 1;
  for (let i = 0; i < 5; i++) drawIcon(ctx, 'star', x + i * 8, y, 7, i < n ? '#e0a020' : 'rgba(255,255,255,.14)');
}

/** Petit message temporaire en bas d'un écran. */
class Toast {
  show(msg) { this.msg = msg; this.until = performance.now() + 1800; }
  draw(ctx) {
    if (!this.msg || performance.now() > this.until) return;
    ctx.font = `600 7px Inter, system-ui, sans-serif`;
    const w = ctx.measureText(this.msg).width + 16;
    ctx.fillStyle = 'rgba(30,20,25,.92)';
    ctx.beginPath(); ctx.roundRect((W - w) / 2, H - 34, w, 15, 7.5); ctx.fill();
    text(ctx, this.msg, (W - w) / 2 + 8, H - 30, '#fff4e0', 7, 600);
  }
}

// ---------- Icônes d'objets ----------


/** Illustration d'un objet (voir itemart.js) : caddies, shakers, soins, ingrédients, objets clés, badges. */
export function drawItemIcon(ctx, item, cx, cy, size) {
  drawItemArt(ctx, item, cx, cy, size);
}

// ---------- Sac ----------

const BAG_TABS = [
  { id: 'caddie', label: 'Caddies', icon: 'shopping-basket' },
  { id: 'soin', label: 'Soins', icon: 'glass-water' },
  { id: 'shaker', label: 'Shakers', icon: 'flask-conical' },
  { id: 'ingredient', label: 'Ingrédients', icon: 'citrus' },
  { id: 'cle', label: 'Objets clés', icon: 'key-round' },
];

const KEY_ITEMS = {
  teilledex: { id: 'teilledex', name: 'TeilleDex', category: 'cle', description: 'Encyclopédie des bouteilles et cocktails. Offert par le Professeur Alambic.' },
};

/**
 * Sac. options.mode = 'world' | 'battle'.
 * options.onThrow(itemId) : lancer un caddie (combat) ; options.onCure(itemId, teamIndex) : soigner (combat, appliqué par le cœur).
 */
export class BagScreen {
  constructor(state, options = {}) {
    this.state = state;
    this.opt = options;
    this.tab = 0;
    this.index = 0;
    this.picking = null; // { itemId, index } quand on choisit la bouteille cible
    this.toast = new Toast();
  }

  entries() {
    const cat = BAG_TABS[this.tab].id;
    if (cat === 'cle') {
      const keys = Object.keys(KEY_ITEMS).filter((k) => this.state.flags[k]).map((k) => ({ item: KEY_ITEMS[k], qty: 1 }));
      if (this.state.flags.carnet) keys.push({ item: this.carnet(), qty: 1 });
      if (this.state.flags.cartKey) keys.push({ item: { id: 'cartKey', name: 'Clé de voiturette', category: 'cle', description: "Clé d'une voiturette du Golf du Château. Menu > Voiturette pour monter ou descendre. Plus rapide que la marche, à utiliser en extérieur. On ne conduit jamais après avoir bu." }, qty: 1 });
      const badges = (this.state.badges ?? []).map((name) => {
        const zone = Object.values(DB.zones).find((z) => z.badge === name);
        return { item: { id: `badge_${name}`, name: `Badge ${name}`, category: 'cle', badge: true, description: `Preuve de victoire contre le champion de la zone ${zone?.name ?? '?'}.` }, qty: 1 };
      });
      return [...keys, ...badges];
    }
    return Object.entries(this.state.items)
      .filter(([id, q]) => q > 0 && DB.items[id]?.category === cat)
      .map(([id, q]) => ({ item: DB.items[id], qty: q }));
  }

  /** Carnet des curiosités : compte des secrets et paniers trouvés, zone par zone. */
  carnet() {
    const f = this.state.flags;
    const found = Object.keys(f).filter((k) => k.startsWith('secret_')).length;
    const lines = Object.entries(MAPS).map(([id, m]) => {
      const sec = (m.secrets ?? []).filter((sc) => f[`secret_${id}_${sc.x}_${sc.y}`]).length;
      const pk = (m.pickups ?? []).filter((p) => f[`pick_${id}_${p.x}_${p.y}`]).length;
      return `${m.name} : ${sec}/${m.secrets?.length ?? 0} · objets ${pk}/${m.pickups?.length ?? 0}`;
    });
    return {
      id: 'carnet', name: 'Carnet des curiosités', category: 'cle',
      description: `Tes trouvailles : ${found} / ${SECRET_COUNT}.\n${lines.join('\n')}`,
    };
  }

  update() {
    if (this.picking) return this.updatePick();
    if (input.wasPressed('back')) { this.closed = true; return; }
    if (input.wasPressed('left')) { this.tab = (this.tab + BAG_TABS.length - 1) % BAG_TABS.length; this.index = 0; }
    if (input.wasPressed('right')) { this.tab = (this.tab + 1) % BAG_TABS.length; this.index = 0; }
    const list = this.entries();
    if (!list.length) return;
    if (input.wasPressed('up')) this.index = (this.index + list.length - 1) % list.length;
    if (input.wasPressed('down')) this.index = (this.index + 1) % list.length;
    this.index = Math.min(this.index, list.length - 1);
    if (input.wasPressed('ok')) this.use(list[this.index].item);
  }

  use(item) {
    const battle = this.opt.mode === 'battle';
    if (item.category === 'caddie') {
      if (!battle) return this.toast.show('À lancer pendant un combat contre une bouteille sauvage.');
      this.closed = true;
      return this.opt.onThrow?.(item.id);
    }
    if (item.category === 'soin') {
      if (!item.cures?.length) return this.toast.show("Effet encore à définir dans le Sheets.");
      this.picking = { itemId: item.id, index: 0 };
      return;
    }
    if (item.category === 'shaker') return this.toast.show("L'évolution au Shaker arrive bientôt !");
    if (item.category === 'ingredient') return this.toast.show('Ingrédient pour les cocktails au Shaker.');
    if (item.id === 'teilledex') { this.closed = true; this.opt.onOpenDex?.(); }
  }

  updatePick() {
    const team = this.state.team;
    if (input.wasPressed('back')) { this.picking = null; return; }
    if (input.wasPressed('up')) this.picking.index = (this.picking.index + team.length - 1) % team.length;
    if (input.wasPressed('down')) this.picking.index = (this.picking.index + 1) % team.length;
    if (!input.wasPressed('ok')) return;
    const c = team[this.picking.index];
    const item = DB.items[this.picking.itemId];
    if (!c.status || !item.cures.includes(c.status.id)) return this.toast.show(`Ça n'aurait aucun effet sur ${c.name}.`);
    // En combat, le sac est en lecture seule : le moteur du cœur applique le soin et consomme l'objet.
    if (this.opt.mode === 'battle') { const i = this.picking.index; this.picking = null; this.closed = true; this.opt.onCure?.(item.id, i); return; }
    const statusName = DB.statuses[c.status.id].name;
    c.status = null;
    this.state.items[item.id]--;
    this.picking = null;
    this.toast.show(`${c.name} n'est plus ${statusName} !`);
  }

  draw(ctx, t) {
    backdrop(ctx, 'Sac', 'backpack', t);
    tabs(ctx, BAG_TABS, this.tab, 10, 25);
    const list = this.entries();

    // Liste
    box(ctx, 8, 44, 150, 180);
    if (!list.length) text(ctx, 'Rien ici pour le moment.', 18, 56, MUTED, 7, 600);
    const visible = 12, start = scrollStart(this.index, list.length, visible);
    list.slice(start, start + visible).forEach(({ item, qty }, i) => {
      const y = 49 + i * 14, sel = start + i === this.index;
      listRow(ctx, 12, y, 140, 13, sel);
      drawItemIcon(ctx, item, 21, y + 6.5, 11);
      text(ctx, item.name, 31, y + 3, INK, 7, sel ? 700 : 500);
      if (item.category !== 'cle') text(ctx, `×${qty}`, 136, y + 3, MUTED, 7, 700);
    });
    scrollbar(ctx, 153, 50, 168, start, visible, list.length);

    // Détail
    box(ctx, 164, 44, 148, 180);
    const cur = list[this.index]?.item;
    if (cur) {
      ctx.fillStyle = 'rgba(243,201,138,.35)';
      ctx.beginPath(); ctx.arc(238, 82, 26, 0, Math.PI * 2); ctx.fill();
      drawItemIcon(ctx, cur, 238, 82, 38);
      text(ctx, cur.name, 172, 114, INK, 9, 800);
      pill(ctx, BAG_TABS.find((b) => b.id === (cur.category ?? 'cle')).label, 172, 126, ACCENT);
      paragraph(ctx, this.describe(cur), 172, 141, 132, 6.8, INK, 9);
    }

    if (this.picking) this.drawPicker(ctx);
    footer(ctx, this.picking ? 'Choisis une bouteille · Échap : annuler' : '◀ ▶ onglets · ▲ ▼ objet · Entrée : utiliser · Échap : fermer');
    this.toast.draw(ctx);
  }

  describe(item) {
    const lines = [];
    if (item.description) lines.push(item.description);
    if (item.category === 'caddie') lines.push(`Capture ×${item.captureMultiplier}.${item.unique ? ' Exemplaire unique.' : ''}`);
    if (item.category === 'shaker') lines.push(`Réussite d'évolution ×${item.successMultiplier}.`);
    if (item.effect) lines.push(item.effect + '.');
    if (item.cures?.length && !item.effect) lines.push(`Soigne : ${item.cures.map((s) => DB.statuses[s].name).join(', ')}.`);
    if (item.obtain) lines.push(`Obtention : ${item.obtain}.`);
    if (item.status === 'tbd' || item.status === 'to_validate') lines.push('(À valider dans le Sheets.)');
    return lines.join('\n');
  }

  drawPicker(ctx) {
    const team = this.state.team;
    ctx.fillStyle = 'rgba(20,12,18,.55)';
    ctx.fillRect(0, 0, W, H);
    const h = team.length * 22 + 22;
    box(ctx, 70, (H - h) / 2, 180, h);
    text(ctx, `Utiliser ${DB.items[this.picking.itemId].name} sur :`, 80, (H - h) / 2 + 7, INK, 7, 700);
    team.forEach((c, i) => {
      const y = (H - h) / 2 + 18 + i * 22;
      listRow(ctx, 74, y, 172, 20, i === this.picking.index);
      drawCreatureSprite(ctx, c.speciesId, 86, y + 18, 16);
      text(ctx, c.name, 98, y + 3, INK, 7, 700);
      text(ctx, c.status ? DB.statuses[c.status.id].name : 'En forme', 98, y + 11, c.status ? C.danger : MUTED, 6, 600);
      hpBar(ctx, 196, y + 8, 44, c.hp, c.maxHp);
    });
  }
}

// ---------- TeilleDex ----------

export class DexScreen {
  constructor(state) {
    this.state = state;
    this.tab = 0;
    this.index = 0;
    this.lists = [Object.values(DB.bottles), Object.values(DB.cocktails)];
  }

  update() {
    if (input.wasPressed('back')) { this.closed = true; return; }
    if (input.wasPressed('left') || input.wasPressed('right')) { this.tab = 1 - this.tab; this.index = 0; }
    const n = this.lists[this.tab].length;
    if (input.wasPressed('up')) this.index = (this.index + n - 1) % n;
    if (input.wasPressed('down')) this.index = (this.index + 1) % n;
  }

  draw(ctx, t) {
    backdrop(ctx, 'TeilleDex', 'book-open', t);
    const dex = this.state.dex;
    const all = [...this.lists[0], ...this.lists[1]];
    const seen = all.filter((s) => dex[s.id]).length;
    const caught = all.filter((s) => dex[s.id] === 'captured').length;
    text(ctx, `Vues ${seen} · Capturées ${caught} / ${all.length}`, 200, 9, '#f3c98a', 7, 700);
    tabs(ctx, [{ label: 'Bouteilles', icon: 'wine' }, { label: 'Cocktails', icon: 'martini' }], this.tab, 10, 25);

    const list = this.lists[this.tab];
    box(ctx, 8, 44, 120, 180);
    const visible = 12, start = scrollStart(this.index, list.length, visible);
    list.slice(start, start + visible).forEach((sp, i) => {
      const y = 49 + i * 14, sel = start + i === this.index, st = dex[sp.id];
      listRow(ctx, 12, y, 110, 13, sel);
      text(ctx, sp.id, 16, y + 3, MUTED, 6.5, 700);
      text(ctx, st ? `${sp.name}${this.state.millesimes?.[sp.id] ? ' ★' : ''}` : '- - - - -', 34, y + 3, st ? INK : MUTED, 7, sel ? 700 : 500);
      if (st === 'captured') drawBasket(ctx, 116, y + 6.5, 9);
      else if (st === 'seen') drawIcon(ctx, 'eye', 112, y + 2.5, 8, MUTED);
    });
    scrollbar(ctx, 123, 50, 168, start, visible, list.length);

    this.drawDetail(ctx, list[this.index], dex[list[this.index].id], t);
    footer(ctx, '◀ ▶ bouteilles / cocktails · ▲ ▼ parcourir · Échap : fermer');
  }

  drawDetail(ctx, sp, st, t) {
    const x = 134, w = 178;
    box(ctx, x, 44, w, 180);
    // Vitrine
    const g = ctx.createRadialGradient(x + 42, 92, 4, x + 42, 92, 44);
    g.addColorStop(0, '#fff3d6'); g.addColorStop(1, 'rgba(243,201,138,.15)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(x + 6, 50, 72, 82, 8); ctx.fill();
    ctx.save();
    if (!st) ctx.filter = 'brightness(0) opacity(.35)'; // silhouette d'une créature inconnue
    drawCreatureSprite(ctx, sp.id, x + 42, 126 + Math.sin(t / 500) * 1, 66);
    ctx.restore();

    const tx = x + 84;
    text(ctx, `N° ${sp.id}`, tx, 52, MUTED, 6.5, 700);
    if (!st) {
      text(ctx, '???', tx, 62, INK, 10, 800);
      paragraph(ctx, 'Pas encore rencontrée. Explore les zones pour la découvrir !', tx, 78, w - 90, 6.8, MUTED);
      return;
    }
    const name = wrap(ctx, sp.name, w - 90, 9);
    name.slice(0, 2).forEach((l, i) => text(ctx, l, tx, 61 + i * 11, INK, 9, 800));
    let y = 63 + Math.min(2, name.length) * 11;
    pill(ctx, profileName(sp.profileId), tx, y, PROFILE_COLORS[sp.profileId] ?? '#888');
    y += 12;
    rarityStars(ctx, sp.rarityId, tx, y);
    y += 10;
    const sub = DB.bottles[sp.id] ? sp.family : `Stade ${sp.stage} · base ${species(sp.baseBottleId)?.name ?? '?'}`;
    paragraph(ctx, sub, tx, y, w - 90, 6.3, MUTED, 2);

    statBars(ctx, sp.stats, x + 8, 138, w - 16);
    let ty = 184;
    if (sp.talent) {
      text(ctx, `Talent : ${sp.talent.name}`, x + 8, ty, ACCENT, 6.8, 800);
      ty = paragraph(ctx, sp.talent.effect, x + 8, ty + 9, w - 16, 6.3, INK, 2);
    }
    const extra = DB.bottles[sp.id]
      ? `${DB.zones[sp.zoneId]?.name ? `Zone : ${DB.zones[sp.zoneId].name}. ` : ''}${st === 'captured' ? sp.description ?? '' : ''}`
      : `Ingrédients : ${(sp.ingredientIds ?? []).map((i) => DB.items[i]?.name ?? i).join(', ')}`;
    paragraph(ctx, extra, x + 8, ty + 1, w - 16, 6.3, MUTED, 2);
  }
}

// ---------- Équipe ----------

export class TeamScreen {
  constructor(state) {
    this.state = state;
    this.index = 0;
    this.mode = 'list'; // list | actions | summary | move
    this.action = 0;
    this.moveFrom = null;
    this.toast = new Toast();
  }

  update() {
    const team = this.state.team;
    if (!team.length) { if (input.wasPressed('back') || input.wasPressed('ok')) this.closed = true; return; }
    if (this.mode === 'summary') {
      if (input.wasPressed('back') || input.wasPressed('ok')) this.mode = 'list';
      if (input.wasPressed('left')) this.index = (this.index + team.length - 1) % team.length;
      if (input.wasPressed('right')) this.index = (this.index + 1) % team.length;
      return;
    }
    if (this.mode === 'actions') {
      if (input.wasPressed('back')) { this.mode = 'list'; return; }
      if (input.wasPressed('up')) this.action = (this.action + 2) % 3;
      if (input.wasPressed('down')) this.action = (this.action + 1) % 3;
      if (input.wasPressed('ok')) {
        if (this.action === 0) this.mode = 'summary';
        else if (this.action === 1) { this.mode = 'move'; this.moveFrom = this.index; }
        else { this.mode = 'shaker'; this.recipe = 0; }
      }
      return;
    }
    if (this.mode === 'shaker') return this.updateShaker();
    if (this.mode === 'evolving') {
      // Scène d'évolution plein écran, puis retour au Shaker
      this.evolution.update();
      if (this.evolution.closed) { this.evolution = null; this.mode = 'shaker'; }
      return;
    }
    // Grille 2 colonnes × 3 lignes
    if (input.wasPressed('back')) {
      if (this.mode === 'move') { this.mode = 'list'; return; }
      this.closed = true; return;
    }
    const n = team.length;
    if (input.wasPressed('left') || input.wasPressed('right')) this.index = Math.min(n - 1, this.index ^ 1);
    if (input.wasPressed('up')) { const i = this.index - 2; this.index = i >= 0 ? i : Math.max(0, n - 1 - ((n - 1 - this.index) % 2)); }
    if (input.wasPressed('down')) { const i = this.index + 2; this.index = i < n ? i : this.index % 2; }
    if (input.wasPressed('ok')) {
      if (this.mode === 'move') {
        [team[this.moveFrom], team[this.index]] = [team[this.index], team[this.moveFrom]];
        this.toast.show('Ordre de l\'équipe modifié.');
        this.mode = 'list';
      } else { this.mode = 'actions'; this.action = 0; }
    }
  }

  updateShaker() {
    const c = this.state.team[this.index];
    const recipes = recipesFor(this.state, c);
    if (input.wasPressed('back')) { this.mode = 'list'; return; }
    if (!recipes.length) return;
    if (input.wasPressed('up')) this.recipe = (this.recipe + recipes.length - 1) % recipes.length;
    if (input.wasPressed('down')) this.recipe = (this.recipe + 1) % recipes.length;
    this.recipe = Math.min(this.recipe, recipes.length - 1);
    if (!input.wasPressed('ok')) return;
    const rec = recipes[this.recipe];
    if (!rec.shaker) return this.toast.show("Il te faut un Shaker (le Professeur t'en a donné un).");
    if (rec.fusion && !rec.fusion.unlocked) return this.toast.show('La fusion se débloque en battant Dédé, le Barman.');
    if (!rec.level.ok) return this.toast.show(`${c.name} doit atteindre le niveau ${rec.level.need} (niveau ${c.level} actuellement).`);
    if (!rec.ready) return this.toast.show('Il manque des ingrédients ou la 2e bouteille.');
    this.evolution = new EvolutionScreen(this.state, c, rec);
    this.mode = 'evolving';
  }

  draw(ctx, t) {
    if (this.mode === 'evolving') return this.evolution.draw(ctx, t);
    if (this.mode === 'shaker') return this.drawShaker(ctx, t);
    backdrop(ctx, 'Équipe', 'users', t);
    const team = this.state.team;
    if (!team.length) {
      text(ctx, "Ton équipe est vide. Va voir le Professeur Alambic !", 30, 110, '#fff4e0', 8, 600);
      return;
    }
    if (this.mode === 'summary') return this.drawSummary(ctx, team[this.index], t);
    for (let i = 0; i < DB.config.teamSize; i++) {
      const c = team[i];
      const x = 10 + (i % 2) * 152, y = 30 + Math.floor(i / 2) * 64;
      if (!c) {
        ctx.strokeStyle = C.line; ctx.lineWidth = 0.7; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, 147, 59, 4); ctx.stroke(); ctx.setLineDash([]);
        continue;
      }
      const sel = i === this.index;
      box(ctx, x, y, 148, 60, sel && this.mode !== 'move');
      if (sel && this.mode === 'move') { ctx.strokeStyle = C.xp; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.roundRect(x + 0.4, y + 0.4, 147.2, 59.2, 4); ctx.stroke(); }
      // Niche sombre derrière la bouteille
      ctx.fillStyle = 'rgba(15,12,18,.6)';
      ctx.beginPath(); ctx.roundRect(x + 5, y + 5, 30, 50, 3); ctx.fill();
      ctx.save();
      if (isKO(c)) ctx.filter = 'grayscale(1) opacity(.6)';
      drawCreatureSprite(ctx, c.speciesId, x + 20, y + 52 + (sel ? Math.sin(t / 200) * 1.2 : 0), 44);
      ctx.restore();
      ctx.font = '600 7.5px Inter, system-ui, sans-serif';
      let name = c.millesime ? `★ ${c.name}` : c.name;
      while (ctx.measureText(name).width > 74 && name.length > 4) name = name.slice(0, -2) + '…';
      text(ctx, name, x + 41, y + 6, c.millesime ? C.gold : INK, 7.5, 600);
      const lv = `N.${c.level ?? '?'}`;
      ctx.font = '700 6.5px Inter, system-ui, sans-serif';
      text(ctx, lv, x + 142 - ctx.measureText(lv).width, y + 7, C.gold, 6.5, 700);
      pill(ctx, profileName(c.profileId), x + 41, y + 17, PROFILE_COLORS[c.profileId] ?? '#888');
      hpBar(ctx, x + 52, y + 31, 90, c.hp, c.maxHp);
      xpBar(ctx, x + 52, y + 39.5, 40, c);
      const hpTxt = `${c.hp} / ${c.maxHp}`;
      ctx.font = '500 6px Inter, system-ui, sans-serif';
      text(ctx, hpTxt, x + 142 - ctx.measureText(hpTxt).width, y + 37, C.text2, 6, 500);
      if (this.mode === 'move' && i === this.moveFrom) pill(ctx, 'à déplacer', x + 92, y + 47, C.xp);
      if (isKO(c)) pill(ctx, 'K.O.', x + 41, y + 47, '#555');
      else if (c.status) pill(ctx, DB.statuses[c.status.id].name, x + 41, y + 47, C.danger);
    }
    if (this.mode === 'actions') {
      const x = 10 + (this.index % 2) * 152 + 66, y = 30 + Math.floor(this.index / 2) * 64 + 18;
      box(ctx, x, y, 78, 48);
      ['Résumé', 'Déplacer', 'Shaker'].forEach((l, i) => {
        listRow(ctx, x + 3, y + 3 + i * 14, 72, 13, i === this.action);
        drawIcon(ctx, ['book-open', 'arrow-up-down', 'flask-conical'][i], x + 7, y + 5.5 + i * 14, 8, ACCENT);
        text(ctx, l, x + 19, y + 6 + i * 14, INK, 7, 700);
      });
    }
    footer(ctx, this.mode === 'move' ? 'Choisis la place de destination · Échap : annuler' : 'Flèches : choisir · Entrée : options · Échap : fermer');
    this.toast.draw(ctx);
  }

  drawShaker(ctx, t) {
    backdrop(ctx, 'Shaker', 'flask-conical', t);
    const c = this.state.team[this.index];
    const recipes = recipesFor(this.state, c);
    const shaker = bestShaker(this.state);
    text(ctx, shaker ? `${shaker.name} (×${shaker.successMultiplier})` : 'Aucun Shaker', 200, 9, '#f3c98a', 7, 700);

    // Bouteille de départ
    box(ctx, 8, 26, 96, 198);
    const g = ctx.createRadialGradient(56, 90, 4, 56, 90, 50);
    g.addColorStop(0, '#fff3d6'); g.addColorStop(1, 'rgba(243,201,138,.1)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(14, 32, 84, 110, 8); ctx.fill();
    drawCreatureSprite(ctx, c.speciesId, 56, 134 + Math.sin(t / 400), 92);
    text(ctx, c.millesime ? `★ ${c.name}` : c.name, 14, 150, c.millesime ? C.gold : INK, 8.5, 800);
    pill(ctx, profileName(c.profileId), 14, 163, PROFILE_COLORS[c.profileId] ?? '#888');
    paragraph(ctx, 'Choisis un cocktail. Les ingrédients sont consommés même si le Shaker rate.', 14, 178, 84, 6, MUTED, 5);

    box(ctx, 110, 26, 202, 198);
    if (!recipes.length) {
      text(ctx, "Aucun cocktail connu à partir de", 120, 40, INK, 7.5, 700);
      text(ctx, 'cette boisson.', 120, 50, INK, 7.5, 700);
      footer(ctx, 'Échap : retour');
      return this.toast.draw(ctx);
    }
    const visible = 4, start = scrollStart(this.recipe, recipes.length, visible);
    recipes.slice(start, start + visible).forEach((rec, i) => {
      const y = 31 + i * 48, sel = start + i === this.recipe;
      if (sel) { ctx.fillStyle = 'rgba(243,201,138,.55)'; ctx.beginPath(); ctx.roundRect(114, y, 194, 46, 5); ctx.fill(); }
      const ck = rec.cocktail;
      ctx.save();
      if (!this.state.dex[ck.id]) ctx.filter = 'brightness(0) opacity(.4)';
      drawCreatureSprite(ctx, ck.id, 132, y + 42, 40);
      ctx.restore();
      text(ctx, ck.name, 150, y + 3, INK, 7.5, 800);
      // Ingrédients
      // Ingrédients en pastilles, sur deux lignes si besoin
      let ix = 150, iy = y + 12;
      for (const ing of rec.ingredients) {
        ctx.font = '700 5.5px Inter, system-ui, sans-serif';
        const w = ctx.measureText(ing.name).width + 10;
        if (ix + w > 304) { ix = 150; iy += 9; }
        ctx.fillStyle = ing.ok ? 'rgba(47,168,79,.18)' : 'rgba(192,57,43,.15)';
        ctx.beginPath(); ctx.roundRect(ix, iy, w, 8, 4); ctx.fill();
        text(ctx, `${ing.ok ? '✓' : '✗'} ${ing.name}`, ix + 2.5, iy + 1.3, ing.ok ? C.hp : C.danger, 5.5, 700);
        ix += w + 2;
      }
      if (!rec.ingredients.length) text(ctx, 'Aucun ingrédient', 150, iy + 1, MUTED, 5.5, 700);
      let ly = iy + 10;
      if (rec.fusion) {
        const label = !rec.fusion.unlocked ? `Fusion verrouillée : ${rec.fusion.name} (bats Dédé)` : `${rec.fusion.ok ? '✓' : '✗'} Fusion : 1 ${rec.fusion.name} (équipe ou cave)`;
        text(ctx, label, 150, ly, rec.fusion.ok ? C.hp : C.danger, 5.6, 700);
        ly += 8;
      }
      text(ctx, `Réussite : ${Math.round(rec.chance * 100)} %`, 150, Math.min(ly, y + 37), rec.ready ? ACCENT : MUTED, 6.3, 800);
      text(ctx, `${rec.level.ok ? '✓' : '✗'} Niv. ${rec.level.need}`, 212, Math.min(ly, y + 37), rec.level.ok ? C.hp : C.danger, 6.3, 800);
      if (rec.ready) pill(ctx, 'PRÊT', 270, y + 35, C.hp);
    });
    scrollbar(ctx, 305, 32, 186, start, visible, recipes.length);
    footer(ctx, '▲ ▼ cocktail · Entrée : secouer · Échap : retour');
    this.toast.draw(ctx);
  }

  drawSummary(ctx, c, t) {
    const sp = species(c.speciesId);
    box(ctx, 8, 26, 120, 198);
    const g = ctx.createRadialGradient(68, 90, 4, 68, 90, 56);
    g.addColorStop(0, '#fff3d6'); g.addColorStop(1, 'rgba(243,201,138,.1)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(14, 32, 108, 100, 8); ctx.fill();
    drawCreatureSprite(ctx, c.speciesId, 68, 126 + Math.sin(t / 400), 88);
    text(ctx, c.millesime ? `★ ${c.name}` : c.name, 16, 138, c.millesime ? C.gold : INK, 9, 800);
    pill(ctx, profileName(c.profileId), 16, 151, PROFILE_COLORS[c.profileId] ?? '#888');
    rarityStars(ctx, c.rarityId, 16, 164);
    text(ctx, `Niv. ${c.level ?? '?'}`, 88, 164, ACCENT, 7, 800);
    hpBar(ctx, 30, 176, 90, c.hp, c.maxHp);
    text(ctx, `${c.hp} / ${c.maxHp}`, 80, 183, INK, 6.5, 600);
    xpBar(ctx, 30, 192, 90, c);
    text(ctx, (c.level ?? 1) >= 50 ? 'Niveau max' : `XP ${c.xp ?? 0} / ${xpToNext(c.level ?? 1)}`, 30, 196, MUTED, 5.5, 700);
    if (c.status) pill(ctx, DB.statuses[c.status.id].name, 16, 206, C.danger);
    // Prochaines évolutions
    const evos = Object.values(DB.cocktails).filter((ck) => ck.evolvesFromId === c.speciesId);
    if (evos.length) {
      const next = evos.map((ck) => ({ ck, lv: evolutionLevel(ck) })).sort((a, b) => a.lv - b.lv);
      const label = next.slice(0, 2).map((e) => `${this.state.dex[e.ck.id] ? e.ck.name : '???'} niv. ${e.lv}`).join(' · ') + (next.length > 2 ? ` +${next.length - 2}` : '');
      text(ctx, `Évolue : ${label}`, 16, 215, MUTED, 5.2, 700);
    }

    box(ctx, 134, 26, 178, 198);
    statBars(ctx, c.stats, 142, 34, 162);
    let y = 82;
    if (sp.talent) {
      text(ctx, `Talent : ${sp.talent.name}`, 142, y, ACCENT, 7, 800);
      y = paragraph(ctx, sp.talent.effect, 142, y + 9, 162, 6.3, INK, 2) + 3;
    }
    text(ctx, 'Attaques', 142, y, ACCENT, 7, 800);
    y += 10;
    for (const m of c.moves) {
      const a = DB.attacks[m.id];
      ctx.fillStyle = a.category === 'strike' ? 'rgba(216,96,42,.12)' : 'rgba(58,122,216,.12)';
      ctx.beginPath(); ctx.roundRect(140, y - 1, 166, 22, 4); ctx.fill();
      text(ctx, a.name, 144, y + 1, INK, 7, 700);
      text(ctx, `PP ${m.pp}/${m.maxPp}`, 272, y + 1, MUTED, 6.3, 700);
      text(ctx, a.category === 'strike' ? `Puissance ${a.power} · Préc. ${Math.round((a.accuracy ?? 1) * 100)} %` : `Statut · ${(a.effect ?? '').slice(0, 38)}`, 144, y + 11, MUTED, 6, 600);
      y += 25;
    }
    footer(ctx, '◀ ▶ bouteille précédente / suivante · Échap : retour');
  }
}

/** Barre d'expérience fine (bleue). */
function xpBar(ctx, x, y, w, c) {
  const k = (c.level ?? 1) >= 50 ? 1 : Math.min(1, (c.xp ?? 0) / xpToNext(c.level ?? 1));
  ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.roundRect(x, y, w, 2.2, 1.1); ctx.fill();
  if (k > 0) { ctx.fillStyle = C.xp; ctx.beginPath(); ctx.roundRect(x, y, Math.max(2.2, w * k), 2.2, 1.1); ctx.fill(); }
}

// ---------- Cave (stockage) ----------

export class CaveScreen {
  constructor(state) {
    this.state = state;
    this.side = 0; // 0 = équipe, 1 = cave
    this.index = 0;
    this.toast = new Toast();
  }

  get list() { return this.side ? this.state.box : this.state.team; }

  update() {
    if (input.wasPressed('back')) { this.closed = true; return; }
    if (input.wasPressed('left') || input.wasPressed('right')) { this.side = 1 - this.side; this.index = 0; }
    const n = this.list.length;
    if (!n) return;
    if (input.wasPressed('up')) this.index = (this.index + n - 1) % n;
    if (input.wasPressed('down')) this.index = (this.index + 1) % n;
    this.index = Math.min(this.index, n - 1);
    if (!input.wasPressed('ok')) return;
    const { team, box: cave } = this.state;
    if (this.side === 0) {
      if (team.length <= 1) return this.toast.show('Il faut garder au moins une bouteille !');
      cave.push(team.splice(this.index, 1)[0]);
      this.toast.show('Bouteille rangée à la cave.');
    } else {
      if (team.length >= DB.config.teamSize) return this.toast.show('Équipe pleine : range d\'abord une bouteille.');
      team.push(cave.splice(this.index, 1)[0]);
      this.toast.show('Bouteille ajoutée à l\'équipe.');
    }
    this.index = Math.max(0, Math.min(this.index, this.list.length - 1));
  }

  draw(ctx, t) {
    backdrop(ctx, 'Cave', 'archive', t);
    tabs(ctx, [{ label: `Équipe ${this.state.team.length}/${DB.config.teamSize}`, icon: 'users' }, { label: `Cave ${this.state.box.length}`, icon: 'archive' }], this.side, 10, 25);
    for (const side of [0, 1]) {
      const list = side ? this.state.box : this.state.team;
      const x = 8 + side * 154;
      box(ctx, x, 44, 150, 180);
      if (!list.length) text(ctx, side ? 'La cave est vide.' : 'Équipe vide.', x + 10, 56, MUTED, 7, 600);
      const active = side === this.side;
      const visible = 8, start = active ? scrollStart(this.index, list.length, visible) : 0;
      list.slice(start, start + visible).forEach((c, i) => {
        const y = 48 + i * 21, sel = active && start + i === this.index;
        listRow(ctx, x + 4, y, 142, 20, sel);
        drawCreatureSprite(ctx, c.speciesId, x + 16, y + 18, 17);
        text(ctx, c.millesime ? `★ ${c.name}` : c.name, x + 28, y + 3, c.millesime ? C.gold : INK, 7, sel ? 800 : 600);
        hpBar(ctx, x + 42, y + 13, 64, c.hp, c.maxHp);
      });
      if (!active) { ctx.fillStyle = 'rgba(30,20,25,.25)'; ctx.beginPath(); ctx.roundRect(x, 44, 150, 180, 6); ctx.fill(); }
    }
    footer(ctx, this.side ? 'Entrée : ajouter à l\'équipe · ◀ ▶ changer de côté · Échap : fermer' : 'Entrée : ranger à la cave · ◀ ▶ changer de côté · Échap : fermer');
    this.toast.draw(ctx);
  }
}

// ---------- Carte du monde ----------
// Ordre de progression des régions (et champion de chacune, pour cocher les badges)
const WORLD_ROUTE = [
  { id: 'bourg', label: 'Bourg-la-Soif' },
  { id: 'supermarche', label: 'Hyper Soif', champion: 'chantal_caisse_rapide' },
  { id: 'route', label: 'Route des Cuves' },
  { id: 'vignoble', label: 'Grand Vignoble' },
  { id: 'cave', label: 'Cave à vin', champion: 'sommelier_edouard' },
  { id: 'halles', label: 'Quartier des Halles' },
  { id: 'ruelle', label: 'Ruelle des Noctambules' },
  { id: 'bar', label: 'Bar de Dédé', champion: 'dede_barman' },
  { id: 'chais', label: 'Quai des Chais' },
  { id: 'distillerie', label: 'Distillerie', champion: 'gourou_camomille' },
  { id: 'landes', label: 'Forêt des Landes' },
  { id: 'pena', label: 'Peña secrète' },
  { id: 'bastide', label: 'Bastide de Saint-Floc' },
  { id: 'arenes', label: 'Arènes', champion: 'champion_zone_5' },
  { id: 'col', label: 'Col des Quatre Vents' },
  { id: 'palais', label: 'Palais du Conseil', champion: 'conseil_4_grammes_4' },
];

/** Couleur d'une tuile sur la mini-carte. */
function miniColor(c) {
  if (c === '#') return '#2f5a2c';
  if ('.fFlBse_'.includes(c)) return '#6f9a52';
  if ('=DI|:'.includes(c)) return '#c9ae80';
  if (c === '~') return '#2f6f8f';
  if (',"yrwuzi'.includes(c)) return '#4b7a3a';
  if (c === 'v') return '#5a6a3a';
  if ('hdXWMHkZQSGOjC%'.includes(c)) return '#8a6a52';
  if ('+aVKP'.includes(c)) return '#4a4a50';
  return '#a8a090';
}

export class WorldMapScreen {
  constructor(state, map, player) {
    this.state = state;
    this.map = map;
    this.player = player;
  }

  update() {
    if (input.wasPressed('back') || input.wasPressed('ok')) this.closed = true;
  }

  draw(ctx, t) {
    backdrop(ctx, 'Carte', 'eye', t);
    const m = this.map;
    const mw = m.rows[0].length, mh = m.rows.length;
    // Mini-carte de la région actuelle
    box(ctx, 8, 26, 196, 198);
    const s = Math.min(186 / mw, 178 / mh);
    const ox = 8 + (196 - mw * s) / 2, oy = 34 + (178 - mh * s) / 2;
    m.rows.forEach((row, y) => [...row].forEach((c, x) => {
      ctx.fillStyle = miniColor(c);
      ctx.fillRect(ox + x * s, oy + y * s, s + 0.05, s + 0.05);
    }));
    // Repères : soins, champions, sorties, joueur
    for (const n of m.npcs) {
      const nx = ox + (n.x + 0.5) * s, ny = oy + (n.y + 0.5) * s;
      if (n.kind === 'healer') { ctx.fillStyle = '#ffffff'; ctx.fillRect(nx - 2.5, ny - 0.8, 5, 1.6); ctx.fillRect(nx - 0.8, ny - 2.5, 1.6, 5); ctx.fillStyle = C.hp; ctx.fillRect(nx - 2, ny - 0.5, 4, 1); ctx.fillRect(nx - 0.5, ny - 2, 1, 4); }
      if (n.kind === 'champion') drawIcon(ctx, 'star', nx - 4, ny - 4, 8, this.state.flags[`beaten_${n.id}`] ? '#9a9a9a' : '#f0c040');
    }
    const exits = new Map();
    for (const [k, w] of Object.entries(m.warps ?? {})) {
      const [x, y] = k.split(',').map(Number);
      if (!exits.has(w.map)) exits.set(w.map, { x, y });
    }
    for (const [dest, p] of exits) {
      const ex = ox + (p.x + 0.5) * s, ey = oy + (p.y + 0.5) * s;
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, Math.PI * 2); ctx.fill();
      const name = MAPS[dest]?.name ?? dest;
      ctx.font = `600 5.5px ${'Inter, system-ui, sans-serif'}`;
      const tw = ctx.measureText(name).width + 6;
      const lx = Math.max(10, Math.min(200 - tw, ex - tw / 2)), ly = ey < oy + 10 ? ey + 4 : ey - 11;
      ctx.fillStyle = 'rgba(20,14,18,.85)'; ctx.beginPath(); ctx.roundRect(lx, ly, tw, 8, 2); ctx.fill();
      text(ctx, name, lx + 3, ly + 1.4, CREAM, 5.5, 600);
    }
    const blink = Math.floor(t / 300) % 2;
    const px = ox + (this.player.x + 0.5) * s, py = oy + (this.player.y + 0.5) * s;
    ctx.fillStyle = blink ? '#ff5a3a' : '#ffffff';
    ctx.beginPath(); ctx.arc(px, py, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1a1014'; ctx.lineWidth = 0.6; ctx.stroke();
    text(ctx, `${m.name}  ·  ${mw} × ${mh}`, 14, 28, INK, 6.5, 700);

    // Itinéraire du monde
    box(ctx, 210, 26, 102, 198);
    text(ctx, 'Itinéraire', 218, 31, ACCENT, 8, 700, SERIF);
    WORLD_ROUTE.forEach((r, i) => {
      const step = Math.min(21, 166 / (WORLD_ROUTE.length - 1));
      const y = 48 + i * step;
      const here = MAPS[r.id] === m;
      if (i < WORLD_ROUTE.length - 1) { ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(221, y + 6, 1.2, step - 6); }
      ctx.fillStyle = here ? '#ff5a3a' : r.champion ? (this.state.flags[`beaten_${r.champion}`] ? C.hp : '#d9b56a') : '#b8a890';
      ctx.beginPath(); ctx.arc(221.6, y + 4, here ? 3.2 : 2.4, 0, Math.PI * 2); ctx.fill();
      const won = r.champion && this.state.flags[`beaten_${r.champion}`];
      text(ctx, r.label + (r.champion && step < 16 ? (won ? ' ✓' : ' ★') : ''), 228, y, here ? INK : won && step < 16 ? C.hp : MUTED, step < 16 ? 6 : 6.6, here ? 800 : 600);
      if (r.champion && step >= 16) text(ctx, this.state.flags[`beaten_${r.champion}`] ? 'Badge obtenu' : 'Arène', 228, y + 8, this.state.flags[`beaten_${r.champion}`] ? C.hp : ACCENT, 5.2, 700);
    });
    footer(ctx, 'Point rouge : ta position · Étoile : champion · Croix : soins · Entrée / Échap : fermer');
  }
}

// ---------- Journal : histoire en cours et quêtes annexes ----------

const JOURNAL_TABS = [{ label: 'Histoire', icon: 'book-open' }, { label: 'Quêtes', icon: 'star' }, { label: 'Défis du jour', icon: 'swords' }, { label: 'Médailles', icon: 'star' }];
const TIER_COLORS = ['#b0703a', '#8f98a6', C.gold, '#5fa8a0', '#6aa8e0'];

function progressBar(ctx, x, y, w, k, color = C.gold) {
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 4, 2); ctx.fill();
  if (k > 0) { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, w * Math.min(1, k)), 4, 2); ctx.fill(); }
}

function playTime(clock = 0) {
  const m = Math.floor(clock / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
}

export class JournalScreen {
  constructor(state, tab = 0) {
    this.state = ensureGoals(state);
    this.tab = tab;
    this.index = 0;
  }

  quests() {
    const st = this.state;
    return Object.entries(QUESTS)
      .filter(([id]) => st.quests?.[id])
      .map(([id, q]) => ({ id, q, done: st.quests[id] === 'done' }))
      .sort((a, b) => a.done - b.done);
  }

  update() {
    if (input.wasPressed('back') || input.wasPressed('ok')) { this.closed = true; return; }
    const n = JOURNAL_TABS.length;
    if (input.wasPressed('left')) { this.tab = (this.tab + n - 1) % n; this.index = 0; sfx('move'); }
    if (input.wasPressed('right')) { this.tab = (this.tab + 1) % n; this.index = 0; sfx('move'); }
    const count = this.tab === 1 ? this.quests().length : this.tab === 3 ? medalStatus(this.state).length : 0;
    if (count) this.index = moveIndexSimple(this.index, count);
  }

  draw(ctx, t) {
    backdrop(ctx, 'Journal', 'star', t);
    const st = this.state;
    text(ctx, `Médailles ${medalCount(st)}/${medalTotal()}`, 232, 9, '#f3c98a', 7, 700);
    tabs(ctx, JOURNAL_TABS, this.tab, 10, 25);
    [this.drawStory, this.drawQuests, this.drawDaily, this.drawMedals][this.tab].call(this, ctx, t);
    footer(ctx, `◀ ▶ onglets${this.tab === 1 || this.tab === 3 ? ' · ▲ ▼ liste' : ''} · Entrée / Échap : fermer`);
  }

  drawStory(ctx) {
    const st = this.state;
    const main = mainObjective(st);
    box(ctx, 8, 44, 304, 84);
    text(ctx, main.chapter, 16, 51, ACCENT, 8.5, 800, SERIF);
    paragraph(ctx, main.text, 16, 66, 288, 7, INK, 6);
    // Carnet de route : ce que le joueur a accompli
    box(ctx, 8, 134, 304, 90);
    text(ctx, 'Carnet de route', 16, 140, ACCENT, 7.5, 800);
    const dex = Object.values(st.dex).filter((v) => v === 'captured').length;
    const total = Object.keys(DB.bottles).length + Object.keys(DB.cocktails).length;
    const s = st.stats;
    const rows = [
      ['Badges', `${st.badges.length} / 5`], ['TeilleDex', `${dex} / ${total}`],
      ['Curiosités', `${Object.keys(st.flags).filter((k) => k.startsWith('secret_')).length} / ${SECRET_COUNT}`], ['Temps de jeu', playTime(st.clock)],
      ['Bouteilles vaincues', s.wins], ['Captures', s.captures],
      ['Duels gagnés', s.trainerWins], ['Évolutions', s.evolutions],
      ['Millésimes ★', s.millesimes], ['Meilleure série', s.bestChain ? `×${s.bestChain}` : '—'],
    ];
    rows.forEach(([k, v], i) => {
      const x = 16 + (i % 2) * 150, y = 154 + Math.floor(i / 2) * 13;
      text(ctx, k, x, y, MUTED, 6.5, 600);
      text(ctx, String(v), x + 84, y, INK, 6.8, 800);
    });
  }

  drawQuests(ctx) {
    const st = this.state;
    box(ctx, 8, 44, 304, 180);
    const list = this.quests();
    if (!list.length) {
      paragraph(ctx, 'Aucune quête pour l\'instant. Certains habitants ont besoin d\'un coup de main : parle à tout le monde !', 16, 54, 288, 6.8, MUTED, 3);
    }
    const visible = 4, start = scrollStart(this.index, list.length, visible);
    list.slice(start, start + visible).forEach(({ q, done }, i) => {
      const y = 52 + i * 42, sel = start + i === this.index;
      if (sel) { ctx.fillStyle = 'rgba(243,201,138,.45)'; ctx.beginPath(); ctx.roundRect(12, y - 3, 290, 39, 5); ctx.fill(); }
      text(ctx, q.title, 16, y, done ? MUTED : INK, 7.5, 800);
      pill(ctx, done ? 'Terminée' : q.place, 236, y - 1, done ? C.hp : '#b8892a');
      paragraph(ctx, q.desc, 16, y + 10, 220, 6, MUTED, 2);
      if (!done) text(ctx, q.progress(st), 16, y + 28, ACCENT, 6, 800);
      else text(ctx, `Récompense : ${q.reward.map(rewardText).join(', ')}`, 16, y + 28, C.hp, 6, 700);
    });
    if (list.length > visible) scrollbar(ctx, 305, 50, 168, start, visible, list.length);
  }

  drawDaily(ctx) {
    const st = this.state;
    const list = dailyStatus(st);
    const d = st.daily;
    box(ctx, 8, 44, 304, 118);
    text(ctx, 'Trois défis, renouvelés chaque jour à minuit', 16, 50, ACCENT, 7.5, 800);
    list.forEach((c, i) => {
      const y = 64 + i * 25;
      text(ctx, `${c.done ? '✓' : '○'} ${c.text}`, 16, y, c.done ? C.hp : INK, 7.2, 800);
      text(ctx, c.done ? 'Récompense reçue' : `Récompense : ${rewardLabel(c.reward)}`, 24, y + 10.5, c.done ? C.hp : MUTED, 6, 600);
      progressBar(ctx, 196, y + 2.5, 76, c.have / c.n, c.done ? C.hp : C.gold);
      text(ctx, `${c.have} / ${c.n}`, 278, y + 1, INK, 6.5, 800);
    });
    const allDone = list.every((c) => c.done);
    text(ctx, allDone ? '★ Les trois sont faits : bonus reçu. À demain !' : 'Bonus des trois défis : 1 Hyper caddie', 16, 142, allDone ? C.hp : ACCENT, 6.6, 800);
    const streak = d?.streak ?? 0;
    text(ctx, `Jours d'affilée : ${streak}  ·  tous les 3 jours : Chariot doré`, 16, 152, MUTED, 6, 700);

    box(ctx, 8, 168, 304, 56);
    const ch = st.chain;
    text(ctx, ch?.n >= 1 ? `Série en cours : ${DB.bottles[ch.id]?.name ?? DB.cocktails[ch.id]?.name ?? ''} ×${ch.n}` : 'Séries de captures', 16, 174, ACCENT, 7.5, 800);
    paragraph(ctx, 'Vaincs ou capture la même espèce plusieurs fois de suite : à chaque maillon, ses bouteilles MILLÉSIMÉES ★ (dorées, plus fortes) et les ingrédients deviennent plus fréquents. Fuir ou perdre casse la série. La nuit, les millésimes sortent davantage.', 16, 186, 288, 6, MUTED, 5);
  }

  drawMedals(ctx) {
    const list = medalStatus(this.state);
    box(ctx, 8, 44, 304, 180);
    const visible = 6, start = scrollStart(this.index, list.length, visible);
    list.slice(start, start + visible).forEach((m, i) => {
      const y = 50 + i * 28.5, sel = start + i === this.index;
      if (sel) { ctx.fillStyle = 'rgba(243,201,138,.45)'; ctx.beginPath(); ctx.roundRect(12, y - 3, 290, 27, 5); ctx.fill(); }
      // Pastilles de paliers : pleines une fois gagnées
      m.tiers.forEach((_, k) => {
        ctx.fillStyle = k < m.tier ? TIER_COLORS[k] : 'rgba(255,255,255,.08)';
        ctx.beginPath(); ctx.arc(20 + k * 9, y + 5, 3.4, 0, Math.PI * 2); ctx.fill();
        if (k < m.tier) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(19 + k * 9, y + 4, 1.1, 0, Math.PI * 2); ctx.fill(); }
      });
      text(ctx, m.name, 66, y, INK, 7.4, 800);
      if (m.tier) pill(ctx, tierName(m.tier - 1), 250, y - 1, TIER_COLORS[m.tier - 1]);
      text(ctx, m.desc, 66, y + 10, MUTED, 6, 600);
      if (m.max) text(ctx, `Complète ! (${m.value})`, 196, y + 10, C.hp, 6, 800);
      else {
        progressBar(ctx, 16, y + 19, 150, m.value / m.next, TIER_COLORS[m.tier]);
        text(ctx, `${Math.min(m.value, m.next)} / ${m.next}`, 172, y + 17, INK, 6, 800);
        text(ctx, `→ ${rewardLabel(tierReward(m.tier))}`, 212, y + 17, MUTED, 5.6, 700);
      }
    });
    if (list.length > visible) scrollbar(ctx, 305, 50, 168, start, visible, list.length);
  }
}

function moveIndexSimple(i, n) {
  if (input.wasPressed('up')) return (i + n - 1) % n;
  if (input.wasPressed('down')) return (i + 1) % n;
  return Math.min(i, n - 1);
}

// ---------- Réglages du son ----------
/** Menu > Réglages : musiques (N), tout le son (M), vue 2D / 3D (V), combats accélérés (F). Mémorisés. */
export class SoundScreen {
  constructor(game = null) { this.game = game; this.index = 0; }
  options() {
    const g = this.game;
    return [
      `Musiques : ${isMusicOff() ? 'coupées' : 'activées'}   (N)`,
      `Tout le son : ${isMuted() ? 'coupé' : 'activé'}   (M)`,
      ...(g ? [`Vue : ${g.view3d ? '3D' : '2D'}   (V)`, `Combats : ${g.fastBattles ? 'accélérés ×2' : 'vitesse normale'}   (F)`] : []),
      'Fermer',
    ];
  }
  update() {
    const opts = this.options();
    this.index = moveIdx(this.index, opts.length);
    if (input.wasPressed('back')) { this.closed = true; return; }
    if (!input.wasPressed('ok')) return;
    const label = opts[this.index], g = this.game;
    if (label.startsWith('Musiques')) toggleMusic();
    else if (label.startsWith('Tout le son')) toggleMute();
    else if (label.startsWith('Vue')) { g.view3d = !g.view3d; try { localStorage.setItem('teilledex.vue', g.view3d ? '3d' : '2d'); } catch { /* rien */ } }
    else if (label.startsWith('Combats')) { g.fastBattles = !g.fastBattles; try { localStorage.setItem('teilledex.rapide', g.fastBattles ? '1' : '0'); } catch { /* rien */ } }
    else this.closed = true;
    sfx('ok');
  }
  draw(ctx, t) {
    backdrop(ctx, 'Réglages', 'volume-2', t);
    const opts = this.options();
    box(ctx, 50, 40, 220, 40 + opts.length * 24);
    opts.forEach((label, i) => {
      const y = 54 + i * 24, sel = i === this.index;
      if (sel) { ctx.fillStyle = 'rgba(226,190,114,.16)'; ctx.beginPath(); ctx.roundRect(58, y - 5, 204, 20, 3); ctx.fill(); }
      text(ctx, label, 68, y, sel ? INK : MUTED, 8, sel ? 800 : 600);
    });
    const y = 56 + opts.length * 24;
    text(ctx, 'Musiques coupées : les bruitages restent. Tout le son : plus aucun bruit.', 60, y, MUTED, 5.8, 500);
    footer(ctx, '▲▼ choisir · Entrée : changer · Échap : retour · Tous les réglages sont mémorisés');
  }
}

function moveIdx(i, n) {
  if (input.wasPressed('up')) return (i + n - 1) % n;
  if (input.wasPressed('down')) return (i + 1) % n;
  return i;
}

// ---------- Commandes ----------
const COMMANDS = [
  ['Se déplacer', 'Flèches ou ZQSD', 'Croix ou stick gauche', 'Croix ◀ ▲ ▶ ▼'],
  ['Valider, parler, fouiller', 'Entrée ou Espace', 'A', 'A'],
  ['Retour, ouvrir le menu', 'Échap ou X', 'B ou Start', 'B'],
  ['Combats accélérés ×2', 'F', 'Y', '×2'],
  ['Couper les musiques', 'N', 'Select', 'Menu > Réglages'],
  ['Couper tout le son', 'M', 'Menu > Réglages', 'Son'],
  ['Vue 2D / 3D', 'V', 'Menu > Réglages', 'Menu > Réglages'],
];

/** Menu > Commandes : clavier, manette et écran tactile. */
export class CommandsScreen {
  update() { if (input.wasPressed('back') || input.wasPressed('ok')) this.closed = true; }
  draw(ctx, t) {
    backdrop(ctx, 'Commandes', 'arrow-up-down', t);
    box(ctx, 8, 26, W - 16, 192);
    const cols = [16, 108, 178, 250];
    ['Action', 'Clavier', 'Manette', 'Tactile'].forEach((h, i) => text(ctx, h, cols[i], 33, ACCENT, 7, 800));
    COMMANDS.forEach((row, r) => {
      const y = 48 + r * 18;
      if (r % 2 === 0) { ctx.fillStyle = 'rgba(226,190,114,.07)'; ctx.fillRect(12, y - 4, W - 24, 18); }
      row.forEach((cell, i) => text(ctx, cell, cols[i], y, i ? INK : MUTED, i ? 6.6 : 6.6, i ? 700 : 600));
    });
    text(ctx, 'Une manette se branche à tout moment. Sur téléphone ou tablette, les boutons apparaissent sous le jeu.', 16, 182, MUTED, 5.8, 500);
    text(ctx, 'Le jeu se sauvegarde aussi tout seul quand tu quittes la page.', 16, 192, MUTED, 5.8, 500);
    footer(ctx, 'Entrée / Échap : retour');
  }
}
