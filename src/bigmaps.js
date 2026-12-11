// Grandes régions générées par code (déterministe : la carte est toujours la même).
// On les construit sur une grille avec quelques outils (rectangles, routes, parcelles de vignes…),
// ce qui permet des cartes immenses sans écrire des milliers de caractères à la main.

// ---------- Outils de grille ----------
function grid(w, h, fill) { return Array.from({ length: h }, () => Array(w).fill(fill)); }
function rect(g, x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j]?.[i] !== undefined) g[j][i] = c; }
function put(g, x, y, c) { if (g[y]?.[x] !== undefined) g[y][x] = c; }
function get(g, x, y) { return g[y]?.[x]; }
/** Route de largeur `w` passant par une suite de points (segments horizontaux / verticaux). */
function road(g, pts, c = '=', w = 2) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    rect(g, Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + w, Math.abs(y1 - y0) + w, c);
  }
}
/** Parcelle de vignes : rangs de ceps (bloquants) séparés d'allées herbeuses (rencontres). */
function vines(g, x, y, w, h) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const edge = i === 0 || i === w - 1;
    put(g, x + i, y + j, j % 2 === 0 && !edge ? 'v' : ',');
  }
}
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function rows(g) { return g.map((r) => r.join('')); }
/** Éparpille un caractère sur les cases d'herbe libres, loin des routes. */
function scatter(g, c, n, rand, area, clear = 1) {
  const [ax, ay, aw, ah] = area;
  let placed = 0, tries = 0;
  while (placed < n && tries++ < n * 40) {
    const x = ax + Math.floor(rand() * aw), y = ay + Math.floor(rand() * ah);
    let ok = get(g, x, y) === '.';
    for (let dy = -clear; dy <= clear && ok; dy++) for (let dx = -clear; dx <= clear; dx++) {
      const t = get(g, x + dx, y + dy);
      if (t !== undefined && !'.#f'.includes(t)) { ok = false; break; }
    }
    if (ok) { put(g, x, y, c); placed++; }
  }
}

const KO = (id, x, y, dir, style, name, talks, gift = null) => ({ id, x, y, dir, kind: 'ko', style, name, talks, gift });

// =====================================================================
// Grand Vignoble de Gascogne : 72 × 64, entre la Route des Cuves et la Cave d'Édouard
// =====================================================================
export function buildVignoble(POOLS) {
  const W = 72, H = 64;
  const g = grid(W, H, '.');
  const rand = rng(2026);
  // Lisière de forêt
  rect(g, 0, 0, W, 2, '#'); rect(g, 0, H - 2, W, 2, '#'); rect(g, 0, 0, 2, H, '#'); rect(g, W - 2, 0, 2, H, '#');
  // Façade de la cave tout au nord
  rect(g, 30, 0, 12, 4, 'W'); put(g, 31, 2, 'k'); put(g, 40, 2, 'k');
  put(g, 35, 3, 'D'); put(g, 36, 3, 'D');
  // La rivière, d'ouest en est
  rect(g, 2, 24, W - 4, 2, '~');
  // Grande route en lacets : on fait le tour du domaine avant d'atteindre la cave
  road(g, [[35, 62], [35, 50], [14, 50], [14, 34], [66, 34]]);
  road(g, [[56, 34], [56, 14], [35, 14], [35, 4]]);
  rect(g, 35, 62, 2, 2, '=');
  // Ponts sur la rivière
  rect(g, 56, 24, 2, 2, '|'); rect(g, 10, 24, 2, 2, '|');
  road(g, [[10, 26], [10, 33]], '=', 2); // chemin du gué ouest vers la route
  road(g, [[10, 12], [10, 23]], '=', 2);
  // Parcelles de vignes
  vines(g, 3, 53, 30, 8);   // A : sud-ouest
  vines(g, 39, 53, 18, 8);  // B : sud-est
  vines(g, 18, 38, 35, 10); // C : centre
  vines(g, 13, 5, 18, 14);  // F : nord-ouest
  vines(g, 40, 4, 14, 8);   // G : nord
  // Champ de tournesols à l'ouest
  rect(g, 3, 27, 6, 21, '"');
  // Domaine du Bon Repos (ferme du vigneron) et son allée
  rect(g, 22, 28, 7, 4, 'h'); put(g, 25, 31, 'd');
  rect(g, 25, 32, 1, 2, '=');
  put(g, 20, 30, 'b'); put(g, 30, 30, 'b'); put(g, 30, 31, 'b');
  // Chapelle des Vendanges
  rect(g, 45, 17, 5, 4, 'h'); put(g, 47, 20, 'd');
  // Golf du Château : club-house, fairway, bunkers, drapeau
  rect(g, 61, 39, 6, 3, 'h'); put(g, 63, 41, 'd');
  rect(g, 59, 43, 11, 18, '_');
  rect(g, 61, 45, 3, 2, ':'); rect(g, 66, 52, 2, 3, ':'); rect(g, 60, 56, 3, 2, ':');
  put(g, 66, 46, '!'); put(g, 62, 58, '!');
  // Arbres, fleurs, lanternes le long de la route
  scatter(g, '#', 70, rand, [2, 2, W - 4, H - 4], 1);
  scatter(g, 'f', 45, rand, [2, 2, W - 4, H - 4], 0);
  for (const [x, y] of [[37, 58], [33, 44], [16, 42], [24, 36], [44, 36], [58, 28], [46, 16], [37, 8]]) if (get(g, x, y) === '.') put(g, x, y, 'l');
  put(g, 37, 52, 's'); put(g, 58, 32, 's'); put(g, 37, 12, 's'); put(g, 12, 36, 's');
  // Lac du Moulin et son îlot : quand il gèle, on traverse à pied jusqu'à la trappe de la cave oubliée
  rect(g, 3, 48, 9, 5, '~');
  rect(g, 6, 49, 3, 3, '.');
  put(g, 7, 50, '^');
  rect(g, 13, 47, 1, 3, '.'); put(g, 13, 48, 's');

  return {
    name: 'Grand Vignoble',
    outdoor: true,
    encounters: { ',': POOLS.vignoble, '"': POOLS.tournesol },
    rows: rows(g),
    start: { x: 35, y: 61 },
    heal: { x: 24, y: 33 },
    lake: { x: 3, y: 48, w: 9, h: 5 },
    lairs: [
      { x: 20, y: 30, kind: 'fut', label: 'le fût du domaine', pool: ['B12', 'B13', 'B19', 'B10', 'B11'], aged: [3, 15] },
      { x: 30, y: 31, kind: 'fut', label: 'le fût du domaine', pool: ['B13', 'B19', 'B10', 'B07'], aged: [5, 20] },
    ],
    signs: {
      '37,52': "« Grand Vignoble de Gascogne ». Vers l'ouest : le Domaine du Bon Repos. Vers le nord : la Cave à vin, au bout des vignes.",
      '58,32': "→ Golf du Château. Location de voiturettes au club-house.",
      '37,12': "↑ Cave à vin du Sommelier Édouard. Dernière ligne droite !",
      '13,48': "Lac du Moulin. Les anciens racontent qu'au cœur de l'hiver, on rejoint l'îlot à pied... et qu'une vieille cave dort dessous.",
      '12,36': "Gué du Moulin. Attention, les tournesols cachent des Floc sauvages.",
    },
    warps: {
      '35,63': { map: 'route', x: 23, y: 1, dir: 'down' },
      '36,63': { map: 'route', x: 24, y: 1, dir: 'down' },
      '35,3': { map: 'cave', x: 9, y: 11, dir: 'up' },
      '36,3': { map: 'cave', x: 10, y: 11, dir: 'up' },
      '7,50': { map: 'cave_oubliee', x: 9, y: 2, dir: 'down' },
    },
    arches: [{ x: 35, y: 63, w: 2, label: 'Route des Cuves' }],
    facade: { x: 30, y: 1, w: 12, h: 3, label: 'CAVE À VIN' },
    labels: [
      { x: 25.5, y: 27, text: 'DOMAINE DU BON REPOS', color: '#6e1a26' },
      { x: 63.5, y: 38.3, text: 'GOLF DU CHÂTEAU', color: '#2e6a3a' },
      { x: 47, y: 16, text: 'CHAPELLE', color: '#5a5a6a' },
    ],
    npcs: [
      { id: 'vigneronne', x: 24, y: 33, dir: 'down', kind: 'healer', style: 'vigneronne', name: 'Vigneronne' },
      {
        id: 'jardinier', x: 60, y: 37, dir: 'down', kind: 'keygiver', style: 'jardinier', name: 'Jardinier du golf',
        lines: [
          'Jardinier : Une voiturette pour traverser le domaine ? Le vignoble est grand, c\'est vrai.',
          "Jardinier : Tiens, voilà une clé. Règle n°1 du golf : on ne conduit pas après avoir bu. Au volant, c'est eau gazeuse.",
        ],
        after: "Jardinier : Ta voiturette roule bien ? Rappel : Menu > Voiturette pour monter ou descendre.",
      },
      { id: 'cart_1', x: 59, y: 40, dir: 'down', kind: 'cart', name: 'Voiturette' },
      { id: 'cart_2', x: 59, y: 42, dir: 'down', kind: 'cart', name: 'Voiturette' },
      {
        id: 'vendangeur', x: 20, y: 48, dir: 'down', kind: 'trainer', sight: 3, style: 'vendangeur', name: 'Vendangeur Pierre',
        team: ['B12', 'B13'],
        intro: ['Pierre : Tu marches sur ma récolte ! On règle ça entre deux rangs de vigne !'],
        win: ['Pierre : Belle vendange... Tiens, du sucre pour tes cocktails.'],
        after: 'Pierre : La cave est tout au nord. Faut faire le tour du domaine, la route serpente.',
        reward: [{ item: 'sucre', qty: 2 }],
      },
      {
        id: 'golfeur', x: 40, y: 33, dir: 'down', kind: 'trainer', sight: 3, style: 'golfeur', name: 'Golfeur Arnaud',
        team: ['B11', 'B14', 'B06'],
        intro: ['Arnaud : Fore ! Ah pardon, c\'est toi. Un petit duel avant mon dix-huit trous ?'],
        win: ['Arnaud : Hors limites... Tiens, des glaçons pour le dix-neuvième trou.'],
        after: 'Arnaud : Le jardinier du club prête des voiturettes. Bien plus rapide pour traverser !',
        reward: [{ item: 'glace_pilee', qty: 2 }, { item: 'tonic', qty: 1 }],
      },
      {
        id: 'caviste_rival', x: 54, y: 20, dir: 'right', kind: 'trainer', sight: 3, style: 'oenologue', name: 'Œnologue Hélène',
        team: ['B19', 'B11', 'B13'],
        intro: ['Hélène : Ton palais est-il prêt pour la cave d\'Édouard ? Vérifions ça.'],
        win: ['Hélène : Robe superbe, finale longue. Tu iras loin.'],
        after: 'Hélène : Édouard adore les bulles. Prévois du Terroir pour lui répondre.',
        reward: [{ item: 'creme_de_cassis', qty: 1 }, { item: 'grand_verre_eau', qty: 1 }],
      },
      {
        id: 'vendangeuse', x: 30, y: 13, dir: 'right', kind: 'trainer', sight: 5, style: 'vendangeuse', name: 'Vendangeuse Lou',
        team: ['B12', 'B20'],
        intro: ['Lou : Les grappes sont à moi ! Allez, en garde !'],
        win: ['Lou : Ok, ok ! Prends ces fruits et file à la cave.'],
        after: 'Lou : Les vignes du nord-ouest sont pleines de Tariquet sauvages.',
        reward: [{ item: 'fruits', qty: 2 }],
      },
      { id: 'pretre', x: 47, y: 21, dir: 'down', kind: 'talk', style: 'pretre', name: 'Frère Anselme',
        lines: ["Frère Anselme : Bienvenue à la Chapelle des Vendanges. Ici, on bénit les tonneaux.", "Frère Anselme : « In vino veritas »… mais avec modération, mon enfant."] },
      KO('ko_vigne_1', 12, 49, 'right', 'ko_e', 'Gaston', [
        ["Gaston : J'ai voulu faire le tour du vignoble à pied... Ça fait trois jours.", 'Gaston : Prends une voiturette au golf. Fais pas comme moi.'],
        ['Gaston : La mare, là... elle sent le Floc. Je sais pas pourquoi.'],
      ], { item: 'eau_gazeuse_soin', qty: 1 }),
      KO('ko_vigne_2', 60, 16, 'left', 'ko_d', 'Mireille', [
        ['Mireille : La dégustation à la chapelle a un peu dérapé.', 'Mireille : Frère Anselme bénit les tonneaux... un peu trop.'],
      ]),
    ],
    secrets: [
      { x: 5, y: 48, lines: ['Le lac sent bizarrement le raisin.', 'Au fond, une vieille bouteille de Floc, encore bouchée !'], gift: { item: 'grand_verre_eau', qty: 1 } },
      { x: 66, y: 46, lines: ['Le drapeau du trou n°9. Une balle de golf est restée au bord.', 'Gravé dessus : « Kévin S.-G., record du parcours : 112 coups ».'] },
      { x: 20, y: 30, lines: ['Un tonneau marqué « Cuvée 1987 – NE PAS OUVRIR ».', 'Tu ne l\'ouvres pas. Sagesse.'] },
      { x: 33, y: 3, lines: ["Gravé dans la pierre de la cave :", '« Ici, chaque bouteille attend son dresseur. »'] },
    ],
    pickups: [
      { x: 6, y: 30, item: 'panier', qty: 2 },
      { x: 50, y: 50, item: 'panier', qty: 1, visible: true },
      { x: 68, y: 60, item: 'super_caddie', qty: 1 },
      { x: 23, y: 21, item: 'citron', qty: 2, visible: true },
      { x: 38, y: 9, item: 'hyper_caddie', qty: 1 },
      { x: 3, y: 12, item: 'grenadine', qty: 1 },
    ],
  };
}

// =====================================================================
// Quartier des Halles : 64 × 48, entre la Cave d'Édouard et la Ruelle des Noctambules
// =====================================================================
export function buildHalles(POOLS) {
  const W = 64, H = 48;
  const g = grid(W, H, '-');
  const rand = rng(1337);
  // Façades qui ferment le quartier
  rect(g, 0, 0, W, 1, 'X'); rect(g, 0, H - 1, W, 1, 'X'); rect(g, 0, 0, 1, H, 'X'); rect(g, W - 1, 0, 1, H, 'X');
  put(g, 31, 0, 'I'); put(g, 32, 0, 'I'); put(g, 31, H - 1, 'I'); put(g, 32, H - 1, 'I');
  // Rues
  for (const y of [10, 24, 38]) rect(g, 1, y, W - 2, 2, '+');
  for (const x of [8, 54]) rect(g, x, 1, 2, H - 2, '+');
  rect(g, 31, 1, 2, H - 2, '+');
  // Maisons de ville le long des rues (portes côté rue)
  const house = (x, y, w, h) => { rect(g, x, y, w, h, 'h'); put(g, x + Math.floor(w / 2), y + h - 1, 'd'); };
  for (const [x, y, w] of [[2, 2, 5], [11, 2, 7], [20, 2, 8], [34, 2, 8], [44, 2, 8], [56, 2, 6], [2, 13, 5], [56, 13, 6], [2, 27, 5], [56, 27, 6], [2, 41, 5], [56, 41, 6], [11, 41, 8], [22, 41, 7], [35, 41, 7], [45, 41, 7]]) house(x, y, w, h3(y));
  function h3() { return 3; }
  // Parc des Platanes (bloc ouest-centre)
  rect(g, 11, 13, 19, 10, '.');
  rect(g, 17, 16, 5, 3, '~');
  rect(g, 20, 13, 1, 10, '='); rect(g, 11, 20, 19, 1, '=');
  rect(g, 12, 14, 4, 2, ','); rect(g, 24, 14, 5, 3, ','); rect(g, 12, 21, 6, 2, ','); rect(g, 23, 21, 6, 2, ',');
  for (const [x, y] of [[11, 13], [29, 13], [11, 17], [29, 18], [16, 22], [26, 19]]) put(g, x, y, '#');
  for (const [x, y] of [[19, 19], [21, 15]]) put(g, x, y, 'B');
  for (const [x, y] of [[19, 13], [21, 22]]) put(g, x, y, 'l');
  scatter(g, 'f', 10, rand, [11, 13, 19, 10], 0);
  // Les Halles : grand marché couvert, étals et terrasses
  rect(g, 35, 27, 17, 5, 'h'); put(g, 43, 31, 'd'); put(g, 44, 31, 'd');
  for (let x = 36; x <= 50; x += 3) rect(g, x, 33, 2, 1, '%');
  rect(g, 34, 35, 19, 2, 'i');
  // Place du Kiosque (bloc est-centre) : terrasses de café et fontaine
  rect(g, 35, 13, 17, 10, '-');
  rect(g, 35, 13, 6, 4, 'i'); rect(g, 46, 18, 6, 4, 'i');
  rect(g, 42, 16, 3, 3, '~'); // fontaine
  for (const [x, y] of [[38, 20], [49, 14]]) put(g, x, y, 'l');
  // Jardin ouvrier (bloc ouest-sud)
  rect(g, 11, 27, 19, 10, '.');
  vines(g, 12, 28, 8, 7);
  rect(g, 22, 28, 7, 7, ',');
  for (const [x, y] of [[11, 27], [29, 36], [21, 36]]) put(g, x, y, '#');
  // Arbres d'alignement le long de l'avenue
  for (let y = 3; y < H - 2; y += 4) for (const x of [30, 33]) if (get(g, x, y) === '-') put(g, x, y, '#');

  return {
    name: 'Quartier des Halles',
    outdoor: true,
    encounters: { ',': POOLS.parc, i: POOLS.ruelle },
    rows: rows(g),
    start: { x: 31, y: 46 },
    heal: { x: 22, y: 19 },
    signs: {},
    warps: {
      '31,47': { map: 'cave', x: 10, y: 2, dir: 'down' },
      '32,47': { map: 'cave', x: 10, y: 2, dir: 'down' },
      '31,0': { map: 'ruelle', x: 13, y: 22, dir: 'up' },
      '32,0': { map: 'ruelle', x: 14, y: 22, dir: 'up' },
    },
    labels: [
      { x: 43.5, y: 26, text: 'LES HALLES', color: '#8a3a1a' },
      { x: 20, y: 12, text: 'PARC DES PLATANES', color: '#2e6a3a' },
      { x: 43, y: 12, text: 'PLACE DU KIOSQUE', color: '#3a5a8a' },
      { x: 20, y: 26, text: 'JARDINS OUVRIERS', color: '#5a6a2a' },
      { x: 31.5, y: 1, text: '↑ RUELLE DES NOCTAMBULES', color: '#5a3a6a' },
    ],
    npcs: [
      { id: 'buvette', x: 22, y: 19, dir: 'down', kind: 'healer', style: 'buvette', name: 'Tenancière de la buvette' },
      { id: 'marchande', x: 43, y: 32, dir: 'down', kind: 'shop', style: 'marchande', name: 'Marchande des Halles' },
      {
        id: 'joggeuse', x: 14, y: 20, dir: 'right', kind: 'trainer', sight: 5, style: 'joggeuse', name: 'Joggeuse Inès',
        team: ['B15', 'B05'],
        intro: ['Inès : Je fais mon footing digestif. Toi, tu fais la digestion de ta défaite !'],
        win: ['Inès : Point de côté... Tiens, du citron vert, c\'est plein de vitamines.'],
        after: 'Inès : Trois tours de parc par jour. Après, terrasse.',
        reward: [{ item: 'citron_vert', qty: 2 }],
      },
      {
        id: 'touriste', x: 39, y: 37, dir: 'up', kind: 'trainer', sight: 3, style: 'touriste', name: 'Touriste Hans',
        team: ['B08', 'B07'],
        intro: ['Hans : Bonjour ! Je cherche « le vrai bar français ». Un duel pour me guider ?'],
        win: ['Hans : Wunderbar ! Prenez ce sirop de menthe, souvenir de mon voyage.'],
        after: 'Hans : On m\'a dit « Chez Dédé », tout au nord. Mais il faut battre son équipe d\'abord.',
        reward: [{ item: 'sirop_de_menthe', qty: 1 }, { item: 'panier', qty: 2 }],
      },
      {
        id: 'livreur', x: 30, y: 30, dir: 'right', kind: 'trainer', sight: 2, style: 'livreur', name: 'Livreur Momo',
        team: ['B17', 'B18'],
        intro: ['Momo : Livraison express de défaite ! Signe ici !'],
        win: ['Momo : Colis refusé... Tiens, un espresso, c\'était pour un client.'],
        after: 'Momo : Je livre la Ruelle tous les soirs. Ça grouille de Kahlúa sauvages.',
        reward: [{ item: 'espresso', qty: 2 }],
      },
      { id: 'jardinier_ouvrier', x: 21, y: 30, dir: 'down', kind: 'talk', style: 'villageois', name: 'Jardinier',
        lines: ["Jardinier : Mes vignes de jardin ne donnent que trois grappes. Mais quelles grappes !", "Jardinier : Les Vins blancs sauvages adorent se cacher entre mes tomates."] },
      { id: 'pigeons', x: 43, y: 19, dir: 'down', kind: 'talk', style: 'patronne', name: 'Dame aux pigeons',
        lines: ["Dame : Les pigeons de la fontaine boivent l'eau du kiosque. Ils sont très hydratés.", 'Dame : Toi aussi, bois de l\'eau, mon petit.'] },
      KO('ko_halles', 50, 22, 'left', 'ko_a', 'Patrice', [
        ['Patrice : Tournée générale à la terrasse... à 11 heures du matin.', "Patrice : Mauvaise idée. Très mauvaise idée."],
        ['Patrice : Le marchand des Halles échange des ingrédients. Le Shaker, c\'est la vie.'],
      ]),
    ],
    secrets: [
      { x: 43, y: 16, lines: ['La fontaine du kiosque. Des pièces au fond…', 'Et un bouchon de champagne avec un vœu écrit dessus : « Battre Dédé ».'] },
      { x: 37, y: 33, lines: ['Un étal de fromages. Le marchand dort sur sa chaise.', 'Une étiquette : « Accord parfait : Comté et Vin jaune ». Noté.'] },
      { x: 17, y: 16, lines: ['Le bassin du parc. Des canards y nagent en cercle.', 'L\'un d\'eux a une capsule de bière coincée dans les plumes.'], gift: { item: 'eau_gazeuse_soin', qty: 1 } },
    ],
    pickups: [
      { x: 28, y: 15, item: 'panier', qty: 1, visible: true },
      { x: 20, y: 34, item: 'menthe', qty: 2 },
      { x: 60, y: 45, item: 'super_caddie', qty: 1 },
      { x: 50, y: 13, item: 'jus_d_orange', qty: 1, visible: true },
      { x: 3, y: 20, item: 'panier', qty: 2 },
    ],
  };
}

// =====================================================================
// Quai des Chais : 60 × 40, zone industrielle entre la Ruelle et la Distillerie (zone 4)
// =====================================================================
export function buildChais(POOLS) {
  const W = 60, H = 40;
  const g = grid(W, H, '.');
  const rand = rng(4404);
  rect(g, 0, 0, W, 2, '#'); rect(g, 0, H - 2, W, 2, '#'); rect(g, 0, 0, 2, H, '#'); rect(g, W - 2, 0, 2, H, '#');
  // Friches (herbes folles entre les entrepôts : bouteilles sauvages)
  rect(g, 3, 11, 10, 6, ','); rect(g, 15, 11, 9, 6, ','); rect(g, 31, 10, 9, 7, ',');
  rect(g, 14, 27, 10, 7, ','); rect(g, 45, 26, 11, 9, ',');
  // Canal (il gèle en hiver) et ses ponts
  rect(g, 27, 2, 2, H - 4, '~');
  // Grand boulevard ouest → est, trottoirs
  rect(g, 0, 19, W, 1, '-'); rect(g, 0, 20, W, 2, '+'); rect(g, 0, 22, W, 1, '-');
  rect(g, 27, 19, 2, 4, '|');
  rect(g, 27, 7, 2, 2, '|'); rect(g, 22, 7, 5, 2, '='); rect(g, 29, 7, 5, 2, '=');
  // Allée de la Distillerie, au nord-est
  rect(g, 46, 6, 1, 13, '-'); rect(g, 47, 6, 2, 13, '+'); rect(g, 49, 6, 1, 13, '-');
  rect(g, 40, 1, 16, 5, 'W'); put(g, 42, 3, 'k'); put(g, 53, 3, 'k');
  put(g, 47, 5, 'D'); put(g, 48, 5, 'D');
  // Entrepôts (chais) avec leurs portes
  rect(g, 4, 3, 8, 5, 'h'); put(g, 7, 7, 'd');
  rect(g, 14, 3, 7, 5, 'h'); put(g, 17, 7, 'd');
  rect(g, 3, 25, 9, 6, 'h'); put(g, 7, 30, 'd');
  rect(g, 32, 25, 10, 6, 'h'); put(g, 36, 30, 'd');
  // Cour de la tonnellerie : fûts empilés
  for (const [x, y] of [[13, 23], [14, 23], [24, 23], [25, 23], [30, 23], [43, 23], [44, 23], [52, 17], [53, 17], [41, 8], [42, 8]]) put(g, x, y, 'b');
  // Clôtures autour des friches
  rect(g, 2, 10, 12, 1, 'F'); rect(g, 30, 9, 11, 1, 'F');
  put(g, 7, 10, ','); put(g, 35, 9, ',');
  scatter(g, '#', 26, rand, [2, 2, W - 4, H - 4], 1);
  scatter(g, 'f', 18, rand, [2, 2, W - 4, H - 4], 0);
  for (const [x, y] of [[4, 18], [12, 18], [20, 18], [34, 18], [42, 18], [54, 18], [45, 10], [50, 14]]) put(g, x, y, 'l');
  put(g, 3, 18, 's'); put(g, 45, 17, 's'); put(g, 56, 18, 's'); put(g, 26, 18, 's');
  // Sortie est : la route du Terroir Gascon (fermée pour l'instant)
  rect(g, W - 2, 20, 2, 2, '+');

  return {
    name: 'Quai des Chais',
    outdoor: true,
    encounters: { ',': POOLS.chais },
    rows: rows(g),
    start: { x: 2, y: 20 },
    heal: { x: 20, y: 17 },
    lake: { x: 27, y: 2, w: 2, h: 36 },
    signs: {
      '3,18': "« Quai des Chais ». Entrepôts, tonnellerie et, au bout de l'allée nord-est : la Distillerie du Vieil Alambic.",
      '45,17': "↑ Distillerie du Vieil Alambic. Écriteau ajouté au feutre vert : « FERMÉ. Propriété de la Team Tisane. Ici, que de l'eau tiède. »",
      '56,18': "→ Terroir Gascon. Route coupée : une banda répète sur la chaussée depuis trois jours.",
      '26,18': "Canal des Chais. Baignade interdite. Patinage toléré en cas de gel.",
    },
    gates: [
      { x: W - 1, y: 20, flag: 'zone5_ouverte', msg: "Une banda occupe toute la route en jouant « Paquito » en boucle. Impossible de passer... pour l'instant." },
      { x: W - 1, y: 21, flag: 'zone5_ouverte', msg: "Une banda occupe toute la route en jouant « Paquito » en boucle. Impossible de passer... pour l'instant." },
    ],
    warps: {
      '0,20': { map: 'ruelle', x: 30, y: 15, dir: 'left' },
      '0,21': { map: 'ruelle', x: 30, y: 16, dir: 'left' },
      '47,5': { map: 'distillerie', x: 14, y: 20, dir: 'up' },
      '48,5': { map: 'distillerie', x: 15, y: 20, dir: 'up' },
    },
    facade: { x: 40, y: 1, w: 16, h: 4, label: 'DISTILLERIE' },
    labels: [
      { x: 8, y: 2.4, text: 'CHAI N°1', color: '#5a3a22' },
      { x: 17.5, y: 2.4, text: 'TONNELLERIE', color: '#5a3a22' },
      { x: 7.5, y: 24.4, text: 'CHAI N°2', color: '#5a3a22' },
      { x: 37, y: 24.4, text: 'EMBOUTEILLAGE', color: '#5a3a22' },
    ],
    npcs: [
      { id: 'cantiniere', x: 20, y: 17, dir: 'down', kind: 'healer', style: 'cantiniere', name: 'Cantinière du quai',
        line: 'Cantinière : Soupe chaude et grand verre d\'eau pour tout le monde ! Tes bouteilles reprennent des couleurs.' },
      { id: 'glaciere', x: 38, y: 18, dir: 'down', kind: 'shop', style: 'marchande', name: 'Marchande de glaçons' },
      {
        id: 'kevin_quai', x: 24, y: 21, dir: 'left', kind: 'trainer', sight: 5, style: 'kevin', name: 'Kévin Sans-Glaçon', rival: true, hideWhenBeaten: true, levelBonus: 2,
        intro: ['Kévin : Toi aussi tu vas à la Distillerie ? Trop tard, j\'y vais en premier !', 'Kévin : Mais avant, je vais te montrer comment j\'ai fait évoluer mon équipe. Sans glaçon, évidemment.'],
        win: ['Kévin : Pfff... T\'as eu de la chance. Et puis la Team Tisane, c\'est TON problème maintenant.', 'Kévin : Je t\'attends au Terroir Gascon. Si la banda finit par se pousser.'],
        reward: [{ item: 'hyper_caddie', qty: 1 }, { item: 'glace_pilee', qty: 2 }],
      },
      {
        id: 'sbire_quai_1', x: 9, y: 22, dir: 'up', kind: 'trainer', sight: 3, style: 'sbire', name: 'Sbire de la Team Tisane',
        team: ['B05', 'B02'],
        intro: ['Sbire : Le quai est sous contrôle ! On remplace les fûts par des sachets de verveine.'],
        win: ['Sbire : Mes sachets... tout mouillés. Tiens, reprends ce citron, il est trop acide pour nous.'],
        after: 'Sbire : Sœur Verveine garde la salle de mise en bouteille. Elle est terrible.',
        reward: [{ item: 'citron', qty: 2 }],
      },
      {
        id: 'sbire_quai_2', x: 33, y: 13, dir: 'left', kind: 'trainer', sight: 4, style: 'sbire_f', name: 'Sbire de la Team Tisane',
        team: ['B03', 'B17'],
        intro: ['Sbire : Chut ! Je cueille de la camomille sauvage. Enfin, des pissenlits. C\'est pareil.', 'Sbire : Tu m\'as fait peur, tu vas le payer !'],
        win: ['Sbire : Ah, la camomille ne calme pas tout, finalement.'],
        after: 'Sbire : La Gourou dit que le rhum, c\'est la tisane des pirates. Ça ne veut rien dire.',
        reward: [{ item: 'sirop_miel_gingembre', qty: 1 }],
      },
      {
        id: 'sbire_quai_3', x: 47, y: 12, dir: 'down', kind: 'trainer', sight: 5, style: 'sbire', name: 'Sbire de la Team Tisane',
        team: ['B08', 'B06', 'B05'],
        intro: ['Sbire : Personne n\'entre à la Distillerie ! Ordre de la Gourou Camomille !', 'Sbire : Ici, on ne distille plus que de la tisane de thym !'],
        win: ['Sbire : D\'accord, d\'accord... Mais à l\'intérieur, les grilles sont fermées. Il faut trouver les vannes.'],
        after: 'Sbire : Les vannes de vapeur ouvrent les grilles. Trois vannes. Je n\'ai rien dit.',
        reward: [{ item: 'angostura', qty: 1 }, { item: 'zeste_d_orange', qty: 2 }],
      },
      {
        id: 'ouvrier_quai', x: 12, y: 32, dir: 'right', kind: 'trainer', sight: 3, style: 'ouvrier', name: 'Tonnelier Marcel',
        team: ['B07', 'B13'],
        intro: ['Marcel : Trente ans que je cercle des fûts ! Voyons si tes bouteilles tiennent le choc.'],
        win: ['Marcel : Bien cerclé ! Tiens, ça vient de la tonnellerie.'],
        after: 'Marcel : Un bon fût, c\'est du chêne, du feu et de la patience. Pas de la verveine.',
        reward: [{ item: 'sucre_de_canne', qty: 2 }],
      },
      {
        id: 'contremaitre', x: 22, y: 9, dir: 'down', kind: 'quest', style: 'contremaitre', name: 'Contremaître Raymond', quest: 'nettoyage_quai',
      },
      {
        id: 'vieux_chai', x: 8, y: 9, dir: 'down', kind: 'quest', style: 'ko_e', name: 'Père Fernand', quest: 'whisky_fernand',
      },
      KO('ko_quai_1', 52, 23, 'left', 'ko_a', 'Docker', [
        ['Docker : J\'ai voulu défier la Team Tisane avec une bière tiède...', 'Docker : Même ma bière était de leur côté.'],
        ['Docker : Le canal gèle certains hivers.', 'Docker : Paraît que les Floc aiment bien glisser dessus.'],
        ['Docker : Le contremaître cherche quelqu\'un pour nettoyer le quai des sbires.', 'Docker : Moi, je surveille. Assis.'],
      ], { item: 'glacon', qty: 2, at: 1 }),
    ],
    secrets: [
      { x: 30, y: 23, lines: ['Sur le fût, quelqu\'un a gravé : « Ici reposent 400 litres de Calvados. Paix à leur âme. »'] },
      { x: 41, y: 8, lines: ['Un fût de la Team Tisane, étiqueté « Kéfir de courgette – NE PAS OUVRIR ».', 'Il fait des bulles. Tu préfères ne pas l\'ouvrir.'], gift: { item: 'eau_gazeuse', qty: 2 } },
    ],
    pickups: [
      { x: 5, y: 15, item: 'super_caddie', qty: 1, visible: true },
      { x: 54, y: 33, item: 'panier', qty: 3 },
      { x: 17, y: 30, item: 'ginger_beer', qty: 2 },
    ],
    lairs: [
      { x: 13, y: 23, kind: 'fut', label: 'le fût de la tonnellerie', pool: ['B08', 'B03', 'B07', 'B02'], aged: [3, 15] },
      { x: 44, y: 23, kind: 'fut', label: 'le fût du quai', pool: ['B08', 'B07', 'B10', 'B03'], aged: [5, 20] },
    ],
  };
}

// =====================================================================
// Distillerie du Vieil Alambic : donjon de la Team Tisane (zone 4), énigme des trois vannes
// =====================================================================
export function buildDistillerie(POOLS) {
  const W = 30, H = 22;
  const g = grid(W, H, 'c');
  rect(g, 0, 0, W, 1, 'W'); rect(g, 0, H - 1, W, 1, 'W'); rect(g, 0, 0, 1, H, 'W'); rect(g, W - 1, 0, 1, H, 'W');
  put(g, 14, H - 1, 'D'); put(g, 15, H - 1, 'D');
  // Cloisons : aile ouest | salle centrale | aile est, et le grand hall au sud
  rect(g, 1, 14, 28, 1, 'W'); rect(g, 10, 1, 1, 13, 'W'); rect(g, 19, 1, 1, 13, 'W');
  put(g, 4, 14, 'c'); put(g, 5, 14, 'c');          // passage libre vers l'aile ouest
  put(g, 14, 14, '¦'); put(g, 15, 14, '¦');        // grille 1 (vanne de l'aile ouest)
  put(g, 19, 10, '¦'); put(g, 19, 11, '¦');        // grille 2 (vanne de la salle centrale) vers l'aile est
  rect(g, 11, 5, 8, 1, 'W'); put(g, 14, 5, '¦'); put(g, 15, 5, '¦'); // grille 3 : la salle des alambics
  // Bougies murales
  for (const [x, y] of [[0, 4], [0, 10], [0, 17], [29, 4], [29, 10], [29, 17], [10, 3], [19, 3]]) put(g, x, y, 'k');
  // Alambics de cuivre
  for (const [x, y] of [[3, 16], [8, 16], [21, 16], [26, 16], [12, 2], [17, 2], [12, 4], [17, 4]]) put(g, x, y, 'Æ');
  // Vannes
  put(g, 2, 2, 'ø'); put(g, 17, 12, 'ø'); put(g, 27, 2, 'ø');
  // Casiers de stockage (bouteilles sauvages)
  rect(g, 3, 6, 5, 2, 'r'); rect(g, 3, 10, 5, 2, 'r'); rect(g, 22, 6, 5, 2, 'r'); rect(g, 22, 12, 5, 1, 'r');
  rect(g, 11, 17, 3, 2, 'r'); rect(g, 16, 17, 3, 2, 'r');
  // Tapis rouge vers la Gourou, fûts
  rect(g, 14, 1, 2, 4, 'R');
  for (const [x, y] of [[1, 19], [2, 19], [27, 19], [28, 19], [11, 13], [18, 13], [28, 7], [1, 12]]) put(g, x, y, 'b');
  put(g, 6, 19, 't'); put(g, 23, 19, 't');

  return {
    name: 'Distillerie du Vieil Alambic',
    dark: true,
    encounters: { r: POOLS.distillerie },
    rows: rows(g),
    start: { x: 14, y: 20 },
    warps: {
      '14,21': { map: 'chais', x: 47, y: 6, dir: 'down' },
      '15,21': { map: 'chais', x: 48, y: 6, dir: 'down' },
    },
    gates: [
      { x: 14, y: 14, flag: 'vanne_1', msg: 'Une lourde grille de cuverie. Un tuyau de vapeur part vers l\'aile ouest.', grille: true },
      { x: 15, y: 14, flag: 'vanne_1', msg: 'Une lourde grille de cuverie. Un tuyau de vapeur part vers l\'aile ouest.', grille: true },
      { x: 19, y: 10, flag: 'vanne_2', msg: 'Une grille vers l\'aile est. Le tuyau descend vers une vanne de la salle centrale.', grille: true },
      { x: 19, y: 11, flag: 'vanne_2', msg: 'Une grille vers l\'aile est. Le tuyau descend vers une vanne de la salle centrale.', grille: true },
      { x: 14, y: 5, flag: 'vanne_3', msg: 'La grille de la salle des alambics. Le tuyau file vers l\'aile est.', grille: true },
      { x: 15, y: 5, flag: 'vanne_3', msg: 'La grille de la salle des alambics. Le tuyau file vers l\'aile est.', grille: true },
    ],
    valves: [
      { x: 2, y: 2, flag: 'vanne_1', msg: 'Une grille s\'ouvre dans le grand hall, au sud !' },
      { x: 17, y: 12, flag: 'vanne_2', msg: 'Une grille s\'ouvre vers l\'aile est !' },
      { x: 27, y: 2, flag: 'vanne_3', msg: 'La grille de la salle des alambics s\'ouvre. La Gourou t\'attend.' },
    ],
    signs: {},
    npcs: [
      {
        id: 'sbire_dist_1', x: 6, y: 4, dir: 'down', kind: 'trainer', sight: 4, style: 'sbire_f', name: 'Sbire de la Team Tisane',
        team: ['B03', 'B05', 'B17'],
        intro: ['Sbire : Pas touche à la vanne ! C\'est elle qui chauffe l\'eau de nos tisanes !'],
        win: ['Sbire : Bon... de toute façon l\'eau tiède, c\'est meilleur sans vapeur.'],
        after: 'Sbire : Chaque vanne ouvre une grille. Ça fait trois grilles. Je sais compter.',
        reward: [{ item: 'menthe', qty: 2 }],
      },
      {
        id: 'sbire_dist_2', x: 13, y: 9, dir: 'right', kind: 'trainer', sight: 4, style: 'sbire', name: 'Sbire de la Team Tisane',
        team: ['B08', 'B02', 'B16'],
        intro: ['Sbire : La salle centrale est à nous ! Ici on fait infuser le whisky dans du tilleul !'],
        win: ['Sbire : Le whisky au tilleul... c\'était une mauvaise idée, en fait.'],
        reward: [{ item: 'sirop_d_orgeat', qty: 1 }],
      },
      {
        id: 'verveine', x: 24, y: 9, dir: 'left', kind: 'trainer', sight: 4, style: 'verveine', name: 'Sœur Verveine', levelBonus: 2, boss: true,
        team: ['B08', 'B03', 'B06'],
        intro: ['Verveine : Tu as forcé deux grilles. Impressionnant, pour un buveur.', 'Verveine : Je suis Sœur Verveine, bras droit de la Gourou. La troisième vanne, tu ne la toucheras pas !'],
        win: ['Verveine : Infusion... ratée... Fais ce que tu veux. La Gourou te réduira en sachets.'],
        after: 'Verveine : La Gourou veut remplacer tous les alambics par des bouilloires. Moi, j\'aimais bien le cognac, avant.',
        reward: [{ item: 'hyper_caddie', qty: 1 }, { item: 'angostura', qty: 2 }],
      },
      {
        id: 'distillateur_captif', x: 25, y: 4, dir: 'down', kind: 'talk', style: 'distillateur', name: 'Maître distillateur', hideIf: 'beaten_gourou_camomille',
        lines: ['Maître distillateur : Tu es venu nous libérer ? Ils m\'ont enfermé avec mes propres fûts !', 'Maître distillateur : La Gourou Camomille est dans la salle des alambics. Ouvre la dernière vanne, là, au fond.'],
      },
      {
        id: 'distillateur_libre', x: 13, y: 7, dir: 'down', kind: 'quest', style: 'distillateur', name: 'Maître distillateur', showIf: 'beaten_gourou_camomille', quest: 'merci_distillateur',
      },
      {
        id: 'gourou_camomille', x: 14, y: 2, dir: 'down', kind: 'champion', style: 'camomille', hideWhenBeaten: true,
        requires: ['verveine'],
        requiresMsg: ['Gourou Camomille : Tu n\'as même pas vaincu Sœur Verveine ? Retourne boire ton eau tiède.'],
        intro: [
          'Gourou Camomille : Ah... un buveur. Approche, approche. Respire. Inspire la camomille.',
          'Gourou Camomille : Le monde a trop bu, mon enfant. Demain, tous les verres seront remplis d\'eau tiède et de kéfir de courgette !',
          'Gourou Camomille : Et tu vas m\'aider... en perdant. Que l\'infusion commence !',
        ],
        win: [
          'Gourou Camomille : Impossible... Mon Penicillin au miel et gingembre... vaincu par des cocktails ?',
          'Gourou Camomille : Ce n\'est pas fini ! Le Terroir Gascon sera ma prochaine tisanerie !',
          'La Gourou s\'enfuit par la porte de service dans un nuage de vapeur de thym...',
        ],
        after: '',
        unlocks: 'distillerie_liberee',
      },
    ],
    secrets: [
      { x: 6, y: 19, lines: ['Sur la table, le carnet de la Gourou : « Recette n°1 : eau tiède. Recette n°2 : eau tiède + 1 feuille. Recette n°3 : voir recette n°1. »'] },
      { x: 23, y: 19, lines: ['Un registre de 1923 : « Alambic n°4 – dit Le Vieil Alambic. A survécu à deux guerres et à trois tontons. »'], gift: { item: 'calvados', qty: 1 } },
    ],
    pickups: [
      { x: 1, y: 13, item: 'super_caddie', qty: 2, visible: true },
      { x: 28, y: 13, item: 'panier', qty: 2 },
    ],
    lairs: [
      { x: 1, y: 19, kind: 'fut', label: 'le fût du hall', pool: ['B08', 'B03', 'B07', 'B10'], aged: [6, 25] },
      { x: 28, y: 7, kind: 'fut', label: 'le fût de l\'aile est', pool: ['B08', 'B07', 'B09', 'B10'], aged: [10, 35] },
    ],
  };
}

export { grid, rect, put, get, road, vines, rng, rows, scatter, KO };
