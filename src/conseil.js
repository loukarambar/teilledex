// Chapitre 6 — Le Conseil des 4 Grammes : le Col des Quatre Vents (route de montagne, dernier duel
// contre Kévin), puis le Palais du Conseil : quatre salles, quatre maîtres du comptoir qui prônent l'excès.
// Le joueur leur prouve que le vrai art, c'est la modération. Après le Président : le Temple de la Modération.
import { grid, rect, put, road, rng, rows, scatter, KO } from './bigmaps.js';

// =====================================================================
// Col des Quatre Vents : 64 × 44, montée vers l'est jusqu'aux portes du Palais.
// =====================================================================
export function buildCol(POOLS) {
  const W = 64, H = 44;
  const g = grid(W, H, '.');
  const rand = rng(6006);
  scatter(g, '#', 520, rand, [2, 2, W - 4, H - 4], 0);
  scatter(g, 'x', 40, rand, [2, 2, W - 4, H - 4], 0);
  rect(g, 0, 0, W, 2, '#'); rect(g, 0, H - 2, W, 2, '#'); rect(g, 0, 0, 2, H, '#'); rect(g, W - 2, 0, 2, H, '#');
  // Sentier en lacets jusqu'au Palais
  road(g, [[0, 20], [14, 20], [14, 34], [30, 34], [30, 10], [46, 10], [46, 26], [59, 26]]);
  rect(g, 0, 20, 2, 2, '=');
  // Alpages (rencontres)
  for (const [x, y, w, h] of [[3, 24, 9, 6], [17, 22, 10, 9], [33, 14, 10, 9], [48, 12, 10, 10], [33, 37, 12, 4], [4, 6, 12, 8]]) rect(g, x, y, w, h, ',');
  // Lac de montagne
  rect(g, 4, 31, 8, 6, '~');
  // Chalet du refuge (soins) et sa clairière
  rect(g, 18, 26, 12, 7, '.');
  rect(g, 20, 27, 6, 3, 'h'); put(g, 23, 29, 'd');
  put(g, 27, 28, 'b'); put(g, 19, 31, 'B'); put(g, 28, 31, 'l'); put(g, 18, 27, 'l');
  // Palais du Conseil : façade de pierre et grande porte
  rect(g, 54, 16, 10, 8, '.');
  rect(g, 56, 17, 8, 7, 'W'); put(g, 59, 23, 'D'); put(g, 60, 23, 'D'); put(g, 57, 22, 'k'); put(g, 62, 22, 'k');
  rect(g, 59, 24, 2, 2, '=');
  for (const [x, y] of [[13, 19], [29, 33], [31, 9], [45, 9], [47, 25], [57, 27]]) put(g, x, y, 'l');
  put(g, 3, 19, 's'); put(g, 32, 33, 's'); put(g, 55, 25, 's');
  put(g, 44, 30, 'b');
  return {
    name: 'Col des Quatre Vents',
    outdoor: true,
    pines: true,
    encounters: { ',': POOLS.col },
    rows: rows(g),
    start: { x: 1, y: 20 },
    heal: { x: 23, y: 31 },
    lake: { x: 4, y: 31, w: 8, h: 6 },
    signs: {
      '3,19': "« Col des Quatre Vents ». Au sommet : le Palais du Conseil des 4 Grammes. Prévoir de l'eau. Beaucoup d'eau.",
      '32,33': "Refuge du col, à l'ouest : soins et ravitaillement. « Ici, on rentre à pied ou on dort sur place. »",
      '55,25': "Palais du Conseil des 4 Grammes. « Seuls les titulaires des cinq badges sont admis. Les autres : demi-tour. »",
    },
    warps: {
      '0,20': { map: 'bastide', x: 55, y: 22, dir: 'left' },
      '0,21': { map: 'bastide', x: 55, y: 23, dir: 'left' },
      '59,23': { map: 'palais', x: 11, y: 54, dir: 'up' },
      '60,23': { map: 'palais', x: 12, y: 54, dir: 'up' },
    },
    facade: { x: 56, y: 17, w: 8, h: 6, label: 'PALAIS DU CONSEIL' },
    labels: [{ x: 23, y: 26.4, text: 'REFUGE', color: '#6e3a1a' }],
    npcs: [
      { id: 'gardienne_refuge', x: 23, y: 31, dir: 'down', kind: 'healer', style: 'mamie_lou', name: 'Gardienne du refuge',
        line: 'Gardienne : Soupe de montagne et grande carafe d\'eau ! Là-haut, le Conseil ne fait pas de cadeaux.' },
      { id: 'marchand_col', x: 26, y: 31, dir: 'down', kind: 'shop', style: 'gemmeur', name: 'Colporteur du col' },
      {
        id: 'alpiniste', x: 16, y: 25, dir: 'left', kind: 'trainer', sight: 3, style: 'randonneuse', name: 'Alpiniste Margaux',
        team: ['B14', 'B06', 'B16'],
        intro: ['Margaux : Trois mille mètres de dénivelé ce matin. Tu crois que tu vas me fatiguer ?'],
        win: ['Margaux : Bon. Je redescends. En marchant, évidemment.'],
        after: 'Margaux : Là-haut, le Conseil reçoit les champions un par un. Et on ne choisit pas l\'ordre.',
        reward: [{ item: 'hyper_caddie', qty: 1 }],
      },
      {
        id: 'berger', x: 28, y: 20, dir: 'left', kind: 'trainer', sight: 4, style: 'chasseur', name: 'Berger Ramuntxo',
        team: ['B12', 'B19', 'B10'],
        intro: ['Ramuntxo : Mes brebis broutent, mes bouteilles se battent. Chacun son métier !'],
        win: ['Ramuntxo : Même mes brebis ont eu pitié de moi.'],
        after: 'Ramuntxo : Le Président du Conseil garde un Cognac centenaire. Il ne le sort que pour les grands jours.',
        reward: [{ item: 'grand_verre_eau', qty: 2 }],
      },
      {
        id: 'guide_montagne', x: 38, y: 11, dir: 'down', kind: 'trainer', sight: 4, style: 'pelotari', name: 'Guide de haute montagne',
        team: ['B04', 'B07', 'B08'],
        intro: ['Guide : Personne ne passe le col sans prouver qu\'il a le pied sûr. Et la tête claire !'],
        win: ['Guide : Pied sûr, tête claire. Tu peux monter.'],
        after: 'Guide : La Baronne Bulles ouvre le bal. Ses bouteilles pétillent... et piquent.',
        reward: [{ item: 'chariot_dore', qty: 1 }],
      },
      {
        id: 'sbire_col', x: 47, y: 18, dir: 'left', kind: 'trainer', sight: 4, style: 'sbire', name: 'Ex-sbire de la Team Tisane',
        team: ['B05', 'B03', 'C20'],
        intro: ['Ex-sbire : J\'ai quitté la Team Tisane... pour postuler au Conseil. Ils m\'ont refusé. Je me venge sur toi !'],
        win: ['Ex-sbire : Bon. Je crois que je vais ouvrir un salon de thé. Un vrai.'],
        reward: [{ item: 'hyper_caddie', qty: 2 }],
      },
      {
        id: 'kevin_col', x: 52, y: 26, dir: 'left', kind: 'trainer', sight: 6, style: 'kevin', name: 'Kévin Sans-Glaçon', rival: true, finalRival: true, hideWhenBeaten: true, levelBonus: 4,
        intro: [
          'Kévin : Je savais que tu viendrais. Moi aussi j\'ai mes cinq badges. Enfin... quatre. Et demi.',
          'Kévin : Avant le Conseil, il y a moi. Notre dernier duel ! Toute mon équipe, sans glaçon, sans pitié !',
        ],
        win: [
          'Kévin : ... J\'ai perdu. Encore. Mais cette fois, je suis content pour toi. Vraiment.',
          'Kévin : Va leur montrer, au Conseil. Et montre-leur qu\'un vrai dresseur sait s\'arrêter. Moi, je t\'attends en bas, avec une limonade.',
        ],
        reward: [{ item: 'chariot_dore', qty: 2 }, { item: 'grand_verre_eau', qty: 3 }],
      },
      KO('ko_col_1', 9, 21, 'down', 'ko_a', 'Fêtard épuisé', [
        ['Fêtard : J\'ai voulu suivre le rythme du Conseil... Quatre grammes, qu\'ils disent. Moi, au bout d\'un verre, je dormais déjà.', 'Fêtard : Ils sont fous, là-haut.'],
        ['Fêtard : Paraît que celui qui les bat entre au Temple de la Modération. Ça doit être reposant.'],
      ], { item: 'eau_gazeuse_soin', qty: 2, at: 1 }),
    ],
    secrets: [
      { x: 23, y: 29, lines: ['La porte du refuge. Un livre d\'or : « Montés à 6, redescendus à 6. Personne n\'a conduit. » Bravo.'] },
      { x: 27, y: 28, lines: ['Un tonneau de neige fondue : l\'eau la plus fraîche du pays.'], gift: { item: 'eau', qty: 3 } },
    ],
    pickups: [
      { x: 6, y: 8, item: 'hyper_caddie', qty: 2 },
      { x: 52, y: 14, item: 'chariot_dore', qty: 1 },
      { x: 36, y: 38, item: 'grand_verre_eau', qty: 2, visible: true },
    ],
    lairs: [
      { x: 44, y: 30, kind: 'fut', label: 'le tonneau du col', pool: ['B09', 'B10', 'B08'], aged: [20, 45] },
    ],
  };
}

// =====================================================================
// Palais du Conseil : 24 × 58. Hall en bas, puis quatre salles l'une au-dessus de l'autre.
// =====================================================================
export const CONSEIL = ['conseil_4_grammes_1', 'conseil_4_grammes_2', 'conseil_4_grammes_3', 'conseil_4_grammes_4'];

export function buildPalais() {
  const W = 24, H = 58;
  const g = grid(W, H, 'c');
  rect(g, 0, 0, W, 2, 'W'); rect(g, 0, 0, 1, H, 'W'); rect(g, W - 1, 0, 1, H, 'W'); rect(g, 0, H - 1, W, 1, 'W');
  // Murs entre les salles (passage de 2 cases au centre, fermé par une grille)
  for (const y of [12, 23, 34, 45]) { rect(g, 0, y, W, 1, 'W'); put(g, 11, y, 'R'); put(g, 12, y, 'R'); }
  // Tapis rouge du bas jusqu'au trône
  rect(g, 11, 2, 2, H - 3, 'R');
  rect(g, 11, H - 1, 2, 1, 'D');
  // Hall : bougies, tables, bancs
  for (const x of [3, 8, 15, 20]) put(g, x, 46, 'k');
  put(g, 4, 52, 't'); put(g, 19, 52, 't'); put(g, 2, 55, 'B'); put(g, 21, 55, 'B');
  // Salle 1 — Baronne Bulles : tables de dégustation
  for (const [x, y] of [[4, 38], [19, 38], [4, 42], [19, 42]]) put(g, x, y, 't');
  for (const x of [3, 20]) put(g, x, 35, 'k');
  // Salle 2 — Commandeur Tourbe : fûts
  for (const [x, y] of [[2, 25], [3, 25], [20, 25], [21, 25], [2, 31], [21, 31], [5, 28], [18, 28]]) put(g, x, y, 'b');
  // Salle 3 — Madame Anisette : comptoir et étagères
  rect(g, 2, 14, 7, 1, 'Q'); rect(g, 15, 14, 7, 1, 'Q'); rect(g, 1, 13, 22, 1, 'Z'); put(g, 11, 13, 'c'); put(g, 12, 13, 'c');
  for (const [x, y] of [[4, 19], [19, 19]]) put(g, x, y, 't');
  // Salle 4 — Président Grand Cru : bougies tout autour
  for (const x of [2, 6, 17, 21]) put(g, x, 2, 'k');
  for (const [x, y] of [[3, 7], [20, 7]]) put(g, x, y, 'b');
  const gate = (y, prev) => [11, 12].map((x) => ({ x, y, flag: `beaten_${prev}`, grille: true, msg: 'Une grille dorée. Elle ne s\'ouvrira qu\'une fois le membre du Conseil de cette salle vaincu.' }));
  return {
    name: 'Palais du Conseil',
    rows: rows(g),
    start: { x: 11, y: 54 },
    heal: { x: 6, y: 50 },
    warps: {
      '11,57': { map: 'col', x: 59, y: 24, dir: 'down' },
      '12,57': { map: 'col', x: 60, y: 24, dir: 'down' },
    },
    gates: [...gate(34, CONSEIL[0]), ...gate(23, CONSEIL[1]), ...gate(12, CONSEIL[2])],
    labels: [
      { x: 12, y: 44.4, text: 'SALLE DES BULLES', color: '#d9b56a' },
      { x: 12, y: 33.4, text: 'SALLE DES FÛTS', color: '#d9b56a' },
      { x: 12, y: 22.4, text: 'SALLE DE L\'ANIS', color: '#d9b56a' },
      { x: 12, y: 11.4, text: 'SALLE DU GRAND CRU', color: '#d9b56a' },
    ],
    npcs: [
      { id: 'sommeliere_palais', x: 6, y: 50, dir: 'down', kind: 'healer', style: 'serveuse', name: 'Sommelière de garde',
        line: 'Sommelière : Un grand verre d\'eau entre chaque salle, c\'est la règle de la maison. Tes bouteilles sont prêtes.' },
      { id: 'boutique_palais', x: 17, y: 50, dir: 'down', kind: 'shop', style: 'marchande', name: 'Boutique du Palais' },
      { id: 'huissier', x: 14, y: 47, dir: 'down', kind: 'talk', style: 'vigile', name: 'Huissier du Conseil',
        lines: ['Huissier : Le Conseil des 4 Grammes vous reçoit. Quatre salles, quatre maîtres, dans l\'ordre.', 'Huissier : Leur devise : « Toujours un dernier pour la route. » Je ne la partage pas. Je rentre en bus.'] },
      {
        id: CONSEIL[0], x: 11, y: 37, dir: 'down', kind: 'trainer', sight: 0, style: 'baronne_bulles', name: 'Baronne Bulles', boss: true, levelBonus: 6,
        team: ['B14', 'C33', 'B11', 'C24'],
        intro: [
          'Baronne Bulles : Bienvenue au Conseil, petit champion. Je suis la Baronne Bulles, première des Quatre.',
          'Baronne Bulles : Ma devise ? Quand la bouteille est ouverte, on la finit. Toujours. Voyons si tu pétilles autant que moi !',
        ],
        win: ['Baronne Bulles : Mes bulles... à plat. Tu ne finis donc jamais les bouteilles, toi ?', 'Baronne Bulles : ... Peut-être que tu as raison. Va. La grille est ouverte.'],
        after: 'Baronne Bulles : Une bouteille ouverte peut se reboucher. Je l\'apprends à mon âge.',
        reward: [{ item: 'hyper_caddie', qty: 2 }],
      },
      {
        id: CONSEIL[1], x: 11, y: 26, dir: 'down', kind: 'trainer', sight: 0, style: 'commandeur_tourbe', name: 'Commandeur Tourbe', boss: true, levelBonus: 7,
        requires: [CONSEIL[0]], requiresMsg: ['Commandeur Tourbe : Hors de ma salle ! La Baronne d\'abord.'],
        team: ['B07', 'B08', 'C17'],
        intro: [
          'Commandeur Tourbe : Halte. Je suis le Commandeur Tourbe. Mes whiskies ont vieilli plus longtemps que toi.',
          'Commandeur Tourbe : Au Conseil, on ne compte pas les verres. On compte les fûts ! En garde !',
        ],
        win: ['Commandeur Tourbe : Battu... par quelqu\'un qui déguste au lieu d\'engloutir. Ma tourbe en fume encore.'],
        after: 'Commandeur Tourbe : Un grand whisky se boit lentement. Je l\'avais oublié.',
        reward: [{ item: 'hyper_caddie', qty: 2 }],
      },
      {
        id: CONSEIL[2], x: 11, y: 15, dir: 'down', kind: 'trainer', sight: 0, style: 'madame_anisette', name: 'Madame Anisette', boss: true, levelBonus: 8, boost: 1.05,
        requires: [CONSEIL[1]], requiresMsg: ['Madame Anisette : Patience, mon lapin. Le Commandeur t\'attend avant moi.'],
        team: ['B17', 'B18', 'C35', 'C36', 'C37'],
        intro: [
          'Madame Anisette : Approche, mon lapin. Je suis Madame Anisette. Chez moi, le pastis se sert sans eau et l\'apéro dure jusqu\'à l\'aube.',
          'Madame Anisette : Tu veux passer ? Il faudra résister à mon tourbillon d\'anis !',
        ],
        win: ['Madame Anisette : Oh là là... Un pastis sans eau, c\'était peut-être une mauvaise idée depuis le début.', 'Madame Anisette : Le Président t\'attend. Lui, c\'est un tout autre cru.'],
        after: 'Madame Anisette : Cinq volumes d\'eau pour un volume de pastis. Je l\'écris sur ma porte.',
        reward: [{ item: 'hyper_caddie', qty: 2 }, { item: 'chariot_dore', qty: 1 }],
      },
      {
        id: CONSEIL[3], x: 11, y: 4, dir: 'down', kind: 'trainer', sight: 0, style: 'president_grand_cru', name: 'Président Grand Cru', boss: true, levelBonus: 8, boost: 1.12, ending: true,
        requires: [CONSEIL[2]], requiresMsg: ['Président Grand Cru : On ne saute pas les étapes, jeune homme. Madame Anisette d\'abord.'],
        team: ['B13', 'B19', 'C26', 'C28', 'B09'],
        intro: [
          'Président Grand Cru : Ainsi, tu as vaincu mes trois conseillers. Je suis le Président Grand Cru, et ce Conseil est mon œuvre.',
          'Président Grand Cru : Quatre grammes, c\'est notre idéal : boire toujours plus, plus vite, plus fort. Les champions qui ne suivent pas le rythme ne méritent pas leur titre.',
          'Président Grand Cru : Toi, tu crois à la modération ? Prouve-le contre mon Cognac centenaire !',
        ],
        win: [
          'Président Grand Cru : ... Mon Cognac centenaire. Vaincu. Par un dresseur qui sait s\'arrêter.',
          'Président Grand Cru : J\'ai passé ma vie à croire que le meilleur verre était le suivant. Tu m\'as montré que c\'est celui qu\'on savoure.',
          'Président Grand Cru : Le Conseil des 4 Grammes est dissous. Désormais, ce sera le Conseil de la Modération. Et tu en es le premier Maître.',
        ],
        reward: [{ item: 'chariot_dore', qty: 3 }],
      },
    ],
    secrets: [
      { x: 4, y: 52, lines: ['Le registre du Palais : « Règlement intérieur, article 1 : on ne quitte jamais le Palais au volant. » Quelqu\'un a souligné trois fois.'] },
      { x: 3, y: 7, lines: ['Un fût scellé, gravé : « Cuvée de la Modération — à ouvrir le jour où un champion battra le Conseil. »'], gift: { item: 'grand_verre_eau', qty: 5 } },
    ],
    pickups: [{ x: 20, y: 55, item: 'hyper_caddie', qty: 3, visible: true }],
  };
}
