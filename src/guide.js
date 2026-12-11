// Guide d'objectif : une consigne courte et une flèche qui montre où aller, même à travers plusieurs
// cartes (on suit les passages d'une carte à l'autre jusqu'à la destination).
import { MAPS } from './maps.js';
import { rematchStrength } from './levels.js';
import { W, H, glass, text, GOLD, CREAM } from './ui.js';

const beaten = (st, id) => !!st.flags[`beaten_${id}`];

/** Prochaine étape de l'histoire : { map, npc?, x?, y?, label } (null quand tout est fait). */
export function objectiveTarget(st) {
  const T = (map, npc, label) => ({ map, npc, label });
  if (!st.team.length) return T('bourg', 'professeur_alambic', 'Va voir le Professeur Alambic');
  if (!beaten(st, 'chantal_caisse_rapide')) return T('supermarche', 'chantal_caisse_rapide', 'Bats Chantal à la caisse de l\'Hyper Soif');
  if (!beaten(st, 'sommelier_edouard')) return T('cave', 'sommelier_edouard', 'Bats le Sommelier Édouard à la Cave');
  if (!beaten(st, 'dede_barman')) {
    const crew = ['serveuse_lulu', 'videur_tonio', 'dj_mixou'].find((id) => !beaten(st, id));
    return crew ? T('bar', crew, 'Bats l\'équipe de Dédé au Bar') : T('bar', 'dede_barman', 'Bats Dédé, le barman');
  }
  if (!beaten(st, 'gourou_camomille')) {
    if (!st.flags.visited_distillerie) return { map: 'distillerie', label: 'Rejoins la Distillerie (Quai des Chais)' };
    const valve = (MAPS.distillerie.valves ?? []).find((v) => !st.flags[v.flag]);
    if (valve) return { map: 'distillerie', x: valve.x, y: valve.y, label: 'Ouvre les vannes de vapeur' };
    if (!beaten(st, 'verveine')) return T('distillerie', 'verveine', 'Bats Sœur Verveine');
    return T('distillerie', 'gourou_camomille', 'Bats la Gourou Camomille');
  }
  if (!st.flags.zone5_ouverte) return T('chais', 'chef_banda', 'Parle au chef de la banda (Quai des Chais)');
  if (!beaten(st, 'gourou_pena')) {
    if (!st.flags.visited_bastide) return { map: 'bastide', label: 'Traverse la forêt jusqu\'à la Bastide' };
    if (!beaten(st, 'verveine_pena')) return T('pena', 'verveine_pena', 'Chasse la Team Tisane de la Peña');
    return T('pena', 'gourou_pena', 'Bats la Gourou dans la Peña');
  }
  for (const id of ['ecarteur_1', 'ecarteur_2', 'champion_zone_5']) if (!beaten(st, id)) return T('arenes', id, id === 'champion_zone_5' ? 'Bats Gaston pour le Béret d\'Or' : 'Bats les écarteurs des Arènes');
  // Chapitre 6 : le Col des Quatre Vents, Kévin, puis les quatre salles du Conseil
  if (!st.flags.visited_col) return { map: 'col', label: 'Franchis la barrière à l\'est de la Bastide' };
  if (!beaten(st, 'kevin_col')) return T('col', 'kevin_col', 'Monte le Col des Quatre Vents (Kévin t\'attend au sommet)');
  const council = [['conseil_4_grammes_1', 'Baronne Bulles'], ['conseil_4_grammes_2', 'Commandeur Tourbe'], ['conseil_4_grammes_3', 'Madame Anisette'], ['conseil_4_grammes_4', 'Président Grand Cru']].find(([id]) => !beaten(st, id));
  if (council) return T('palais', council[0], `Palais du Conseil : bats ${council[1]}`);
  // Après l'histoire : revanches des champions, le moins défié d'abord
  const champs = [['supermarche', 'chantal_caisse_rapide', 'Chantal'], ['cave', 'sommelier_edouard', 'Édouard'], ['bar', 'dede_barman', 'Dédé'], ['arenes', 'champion_zone_5', 'Gaston']];
  const [map, id, who] = champs.reduce((a, c) => ((st.flags[`champ_rev_${c[1]}`] ?? 0) < (st.flags[`champ_rev_${a[1]}`] ?? 0) ? c : a));
  return T(map, id, `Revanche des champions : défie ${who} (${rematchStrength(st.flags[`champ_rev_${id}`] ?? 0).label})`);
}

/** Carte suivante sur le plus court chemin (en nombre de passages) entre deux cartes. */
function nextMap(from, to) {
  if (from === to) return to;
  const prev = { [from]: null };
  const queue = [from];
  while (queue.length) {
    const m = queue.shift();
    for (const w of Object.values(MAPS[m]?.warps ?? {})) {
      if (w.map in prev || !MAPS[w.map]) continue;
      prev[w.map] = m;
      if (w.map === to) {
        let cur = to;
        while (prev[cur] !== from) cur = prev[cur];
        return cur;
      }
      queue.push(w.map);
    }
  }
  return null;
}

/** Case visée sur la carte actuelle : la destination, ou le passage qui y mène. */
export function guideTile(mapId, player, target) {
  if (!target) return null;
  if (target.map === mapId) {
    if (target.npc) {
      const n = MAPS[mapId].npcs?.find((o) => o.id === target.npc);
      if (n) return { x: n.x, y: n.y, here: true };
    }
    if (target.x != null) return { x: target.x, y: target.y, here: true };
    return null;
  }
  const hop = nextMap(mapId, target.map);
  if (!hop) return null;
  let best = null;
  for (const [k, w] of Object.entries(MAPS[mapId].warps ?? {})) {
    if (w.map !== hop) continue;
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(x - player.x) + Math.abs(y - player.y);
    if (!best || d < best.d) best = { x, y, d, hop };
  }
  return best && { x: best.x, y: best.y, via: MAPS[hop].name };
}

/**
 * Dessine la consigne et la flèche. project(tx, ty, h) donne la position à l'écran d'un point de la carte
 * (en tuiles) ; me : position du joueur à l'écran.
 */
export function drawGuide(ctx, target, tile, project, me, t) {
  if (!target) return;
  // Consigne en bas de l'écran
  const label = tile?.via ? `${target.label} · par ${tile.via}` : target.label;
  ctx.save();
  ctx.font = '700 6.6px Inter, sans-serif';
  const w = Math.min(W - 20, ctx.measureText(label).width + 26);
  const x = (W - w) / 2, y = H - 19;
  glass(ctx, x, y, w, 14, 4);
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(x + 8, y + 4); ctx.lineTo(x + 13, y + 7); ctx.lineTo(x + 8, y + 10); ctx.fill();
  text(ctx, label, x + 17, y + 3.6, CREAM, 6.6, 700);
  ctx.restore();
  if (!tile) return;
  drawPointer(ctx, project(tile.x, tile.y, 1.7), me, t);
}

/** Chevron qui montre une case : au-dessus si elle est à l'écran, sinon au bord, dans sa direction. */
export function drawPointer(ctx, p, me, t, color = '#ffd76a') {
  const dist = Math.hypot(p.x - me.x, p.y - me.y);
  if (dist < 14) return; // on y est
  const bob = Math.sin(t / 180) * 2.5;
  ctx.save();
  if (p.x > 10 && p.x < W - 10 && p.y > 26 && p.y < H - 26) {
    // Cible visible : chevron doré qui rebondit au-dessus
    ctx.translate(p.x, p.y - 6 + bob);
    chevron(ctx, Math.PI / 2, color);
  } else {
    // Cible hors de l'écran : flèche au bord, dans sa direction
    const a = Math.atan2(p.y - me.y, p.x - me.x);
    const rx = W / 2 - 18, ry = H / 2 - 30;
    const k = 1 / Math.max(Math.abs(Math.cos(a)) / rx, Math.abs(Math.sin(a)) / ry);
    ctx.translate(W / 2 + Math.cos(a) * (k + bob * 0.6), H / 2 + Math.sin(a) * (k + bob * 0.6));
    chevron(ctx, a, color);
  }
  ctx.restore();
}

function chevron(ctx, a, color = '#ffd76a') {
  ctx.rotate(a);
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 4;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -7); ctx.lineTo(-1, 0); ctx.lineTo(-4, 7); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = 0.8; ctx.stroke();
}
