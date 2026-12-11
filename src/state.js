// État de partie + sauvegarde locale (localStorage). Format versionné pour évoluer plus tard.
import { ensureLevel, applyLevel } from './creature.js';

const KEY = 'teilledex.save';
const VERSION = 1;

export function newState() {
  return {
    version: VERSION,
    mapId: 'bourg',
    mapVersion: 2, // version du découpage des cartes (pour migrer les positions)
    pos: null,
    team: [],   // instances de créatures (voir creature.js)
    box: [],    // créatures capturées au-delà de la taille d'équipe
    items: {},  // { itemId: quantité }
    dex: {},    // { speciesId: 'seen' | 'captured' }
    flags: {},
    badges: [],   // noms des badges obtenus
    lastHeal: null, // { mapId, pos } : où l'on revient après une défaite
  };
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* stockage indisponible */ }
}

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s?.version !== VERSION) return null;
    // Migration douce des anciennes sauvegardes
    s.badges ??= [];
    s.box ??= [];
    if (!s.mapId || !s.mapId.length) s.mapId = 'bourg';
    // v2 : la Route des Cuves s'élargit de 16 colonnes à gauche
    if ((s.mapVersion ?? 1) < 2) {
      if (s.mapId === 'route' && s.pos) s.pos.x += 16;
      if (s.lastHeal?.mapId === 'route') s.lastHeal.pos.x += 16;
      s.mapVersion = 2;
    }
    // Niveaux : les bouteilles d'avant le système de niveaux démarrent selon la progression (badges)
    for (const c of [...s.team, ...s.box]) {
      ensureLevel(c, Math.min(30, 6 + 4 * s.badges.length));
      // Stats recalculées avec la formule unique (corrige les bouteilles créées avec l'ancienne)
      const ratio = c.maxHp ? c.hp / c.maxHp : 1;
      applyLevel(c);
      c.hp = c.hp <= 0 ? 0 : Math.max(1, Math.round(c.maxHp * ratio));
    }
    return s;
  } catch {
    return null;
  }
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch { /* rien */ }
}

// Copie de secours : une nouvelle partie ne détruit jamais l'ancienne, elle la met de côté.
const BACKUP = `${KEY}.secours`;

/** Met la partie actuelle de côté (au lieu de l'effacer). */
export function backupSave() {
  try {
    const cur = localStorage.getItem(KEY);
    if (cur) localStorage.setItem(BACKUP, cur);
    localStorage.removeItem(KEY);
  } catch { /* stockage indisponible */ }
}

/** La partie mise de côté, lisible et différente de la partie actuelle. */
export function backupInfo() {
  try {
    const raw = localStorage.getItem(BACKUP);
    if (!raw || raw === localStorage.getItem(KEY)) return null;
    const s = JSON.parse(raw);
    return s?.version === VERSION ? s : null;
  } catch { return null; }
}

/** Échange la partie actuelle et la partie mise de côté (on peut donc revenir en arrière). */
export function restoreBackup() {
  try {
    const bak = localStorage.getItem(BACKUP), cur = localStorage.getItem(KEY);
    if (!bak) return false;
    localStorage.setItem(KEY, bak);
    if (cur) localStorage.setItem(BACKUP, cur); else localStorage.removeItem(BACKUP);
    return true;
  } catch { return false; }
}
