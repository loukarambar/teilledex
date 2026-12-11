// Chapitre 5 — Le Terroir Gascon : la Forêt des Landes, la Peña secrète, la Bastide de Saint-Floc
// et ses Arènes, où attend le cinquième champion. Cartes générées comme celles de bigmaps.js.
import { grid, rect, put, get, road, vines, rng, rows, scatter, KO } from './bigmaps.js';

// =====================================================================
// Forêt des Landes : 72 × 58. Pins à perte de vue, fougères, lagune, airial au milieu.
// =====================================================================
export function buildLandes(POOLS) {
  const W = 72, H = 58;
  const g = grid(W, H, '.');
  const rand = rng(4005);
  // Forêt de pins très dense, puis on y taille pistes et clairières
  scatter(g, '#', 900, rand, [2, 2, W - 4, H - 4], 0);
  rect(g, 0, 0, W, 2, '#'); rect(g, 0, H - 2, W, 2, '#'); rect(g, 0, 0, 2, H, '#'); rect(g, W - 2, 0, 2, H, '#');
  // Pistes de sable
  road(g, [[0, 28], [20, 28], [20, 12], [48, 12], [48, 40], [70, 40]]);
  road(g, [[20, 28], [20, 44], [12, 44]]);
  road(g, [[48, 26], [32, 26]]);
  road(g, [[34, 12], [34, 6], [10, 6]]);
  rect(g, 0, 28, 2, 2, '='); rect(g, W - 2, 40, 2, 2, '=');
  // Airial de Mamie Lou : grande clairière, ferme landaise, puits, tonneaux
  rect(g, 24, 16, 18, 16, '.');
  road(g, [[32, 26], [32, 30]]);
  rect(g, 27, 18, 8, 4, 'h'); put(g, 30, 21, 'd');
  put(g, 36, 19, 'b'); put(g, 37, 19, 'b'); put(g, 26, 23, 'B'); put(g, 38, 23, 'B');
  put(g, 25, 17, 'l'); put(g, 40, 17, 'l'); put(g, 25, 30, 'l'); put(g, 40, 30, 'l');
  rect(g, 37, 26, 3, 3, ','); rect(g, 26, 26, 3, 3, 'f');
  // Fougères (bouteilles sauvages) entre les pins
  for (const [x, y, w, h] of [[3, 30, 15, 8], [22, 33, 18, 8], [50, 14, 14, 9], [52, 28, 15, 9], [24, 3, 9, 3], [50, 45, 16, 8], [5, 13, 13, 8]]) rect(g, x, y, w, h, ',');
  // La lagune de Hourtin-sur-Pin et sa plage
  rect(g, 3, 45, 16, 9, ':'); rect(g, 4, 46, 13, 7, '~'); rect(g, 12, 44, 2, 2, '=');
  // Palombière perchée (nord-est) : une cabane sur pilotis
  rect(g, 60, 4, 4, 3, 'h'); put(g, 61, 6, 'd');
  road(g, [[48, 12], [56, 12], [56, 6], [59, 6]], '=', 1);
  // Entrée cachée de la Peña : une porte de cave sous un rocher, au fond des pins (nord-ouest)
  rect(g, 6, 2, 6, 3, 'W'); put(g, 8, 4, 'D'); put(g, 9, 4, 'D'); put(g, 7, 3, 'k'); put(g, 10, 3, 'k');
  road(g, [[8, 5], [8, 6]], '=', 2);
  // Bancs, lanternes, panneaux le long de la piste
  for (const [x, y] of [[4, 27], [18, 27], [22, 14], [46, 14], [50, 38], [66, 39], [22, 42]]) put(g, x, y, 'l');
  put(g, 3, 27, 's'); put(g, 22, 27, 's'); put(g, 47, 11, 's'); put(g, 66, 42, 's'); put(g, 13, 43, 's'); put(g, 12, 7, 's');
  put(g, 30, 13, 'B'); put(g, 54, 41, 'B');
  // Tonneaux du gemmeur (cachettes) et feu de camp des bandas
  put(g, 44, 34, 'b'); put(g, 16, 9, 'b'); put(g, 62, 50, 'e');
  put(g, 64, 32, 'b');

  return {
    name: 'Forêt des Landes',
    outdoor: true,
    pines: true,
    encounters: { ',': POOLS.landes },
    rows: rows(g),
    start: { x: 1, y: 28 },
    heal: { x: 31, y: 23 },
    lake: { x: 4, y: 46, w: 13, h: 7 },
    signs: {
      '3,27': "« Forêt des Landes ». Un million de pins, trois pistes de sable, et quelque part une peña dont personne ne parle.",
      '22,27': "↑ Airial de Mamie Lou (soins, ravitaillement). ↓ Lagune de Hourtin-sur-Pin.",
      '47,11': "→ Palombière du Grand Pin. Silence ! On guette les palombes.",
      '66,42': "→ Bastide de Saint-Floc et ses Arènes. Fête annulée « jusqu'à nouvel ordre ».",
      '13,43': "Lagune. Les Floc de Gascogne adorent se dorer sur la plage. Quand il gèle, la lagune se traverse à pied.",
      '12,7': "Une flèche gravée dans l'écorce, pointant vers le rocher : « PEÑA — on frappe 3 fois et on dit Paquito ».",
    },
    warps: {
      '0,28': { map: 'chais', x: 58, y: 20, dir: 'left' },
      '0,29': { map: 'chais', x: 58, y: 21, dir: 'left' },
      '71,40': { map: 'bastide', x: 1, y: 22, dir: 'right' },
      '71,41': { map: 'bastide', x: 1, y: 23, dir: 'right' },
      '8,4': { map: 'pena', x: 14, y: 17, dir: 'up' },
      '9,4': { map: 'pena', x: 15, y: 17, dir: 'up' },
    },
    labels: [
      { x: 31, y: 17.4, text: 'AIRIAL DE MAMIE LOU', color: '#6e3a1a' },
      { x: 62, y: 3.4, text: 'PALOMBIÈRE', color: '#4a3a22' },
    ],
    npcs: [
      { id: 'mamie_lou', x: 31, y: 23, dir: 'down', kind: 'healer', style: 'mamie_lou', name: 'Mamie Lou',
        line: 'Mamie Lou : Assieds-toi, petit. Un bol de garbure et tes bouteilles repartent comme en quarante !' },
      { id: 'resinier', x: 34, y: 23, dir: 'down', kind: 'shop', style: 'gemmeur', name: 'Résinier ambulant' },
      {
        id: 'kevin_landes', x: 20, y: 20, dir: 'down', kind: 'trainer', sight: 5, style: 'kevin', name: 'Kévin Sans-Glaçon', rival: true, hideWhenBeaten: true, levelBonus: 3,
        intro: ['Kévin : La banda s\'est enfin poussée ? Évidemment, c\'est grâce à moi.', 'Kévin : Je vais devenir le Béret d\'Or avant toi. Prépare-toi à boire la tasse !'],
        win: ['Kévin : ... D\'accord. Tu es fort. Très fort, même. Mais ne le répète pas.', 'Kévin : Il paraît que la Gourou Camomille se cache dans une peña, au nord-ouest. Moi, j\'ai peur du noir. Je veux dire : j\'ai autre chose à faire.'],
        reward: [{ item: 'chariot_dore', qty: 1 }, { item: 'glace_pilee', qty: 3 }],
      },
      {
        id: 'chasseur_palombe', x: 56, y: 9, dir: 'down', kind: 'trainer', sight: 4, style: 'chasseur', name: 'Chasseur Bernard',
        team: ['B12', 'B19'],
        intro: ['Bernard : Chut ! Tu vas faire fuir les palombes ! ... Trop tard. Tu vas me le payer.'],
        win: ['Bernard : Bon. Pas de palombes, pas de victoire. Journée parfaite, quoi.'],
        after: 'Bernard : De la palombière, on voit toute la forêt. On voit même la fumée qui sort du rocher, au nord-ouest. Bizarre, non ?',
        reward: [{ item: 'super_caddie', qty: 2 }],
      },
      {
        id: 'gemmeur', x: 45, y: 34, dir: 'left', kind: 'trainer', sight: 3, style: 'gemmeur', name: 'Gemmeur Jeannot',
        team: ['B07', 'B10'],
        intro: ['Jeannot : Je récolte la résine des pins depuis l\'âge de huit ans. Et toi, tu récoltes des baffes ?'],
        win: ['Jeannot : Collant, ce combat. Comme la résine.'],
        after: 'Jeannot : Les vieux tonneaux de la forêt gardent parfois un Armagnac oublié. Fouille-les.',
        reward: [{ item: 'sucre_de_canne', qty: 2 }, { item: 'angostura', qty: 1 }],
      },
      {
        id: 'randonneuse', x: 14, y: 31, dir: 'right', kind: 'trainer', sight: 4, style: 'randonneuse', name: 'Randonneuse Inès',
        team: ['B20', 'B14'],
        intro: ['Inès : Quarante kilomètres de piste aujourd\'hui ! Un petit combat pour s\'étirer ?'],
        win: ['Inès : Ouf. Je crois que j\'ai une ampoule. Au moral.'],
        after: 'Inès : La lagune, au sud, est magnifique au coucher du soleil. Et pleine de Floc.',
        reward: [{ item: 'eau_gazeuse_soin', qty: 2 }],
      },
      {
        id: 'bandero_1', x: 49, y: 22, dir: 'left', kind: 'trainer', sight: 5, style: 'bandero', name: 'Trompettiste de banda',
        team: ['B18', 'B17'],
        intro: ['Trompettiste : Pouet ! Pouet pouet ! ... Pardon, je répète. Toi aussi tu veux danser ?'],
        win: ['Trompettiste : Pouêêêt... (fausse note)'],
        after: 'Trompettiste : Le chef nous a dit de rentrer à la Bastide. La fête reprendra quand la Team Tisane aura vidé les lieux.',
        reward: [{ item: 'citron_vert', qty: 2 }],
      },
      {
        id: 'bandera_1', x: 58, y: 40, dir: 'left', kind: 'trainer', sight: 4, style: 'bandera', name: 'Grosse caisse de banda',
        team: ['B13', 'B19'],
        intro: ['Grosse caisse : BOUM ! BOUM ! Tu sens le rythme ? Moi je sens la victoire !'],
        win: ['Grosse caisse : boum... (tout petit)'],
        after: 'Grosse caisse : Le champion de la Bastide, Gaston, ne se bat qu\'aux Arènes. Et seulement les jours de fête.',
        reward: [{ item: 'grenadine', qty: 2 }],
      },
      {
        id: 'sbire_landes_1', x: 24, y: 9, dir: 'down', kind: 'trainer', sight: 4, style: 'sbire', name: 'Sbire de la Team Tisane',
        team: ['B05', 'B06', 'B03'],
        intro: ['Sbire : On plante de la verveine entre les pins ! D\'ici dix ans, ce sera la Forêt des Tisanes !'],
        win: ['Sbire : La verveine ne pousse pas dans le sable... On aurait dû y penser.'],
        after: 'Sbire : La Gourou s\'est installée dans la peña. Elle dit que l\'ambiance y est « apaisante ». Elle ment, c\'est humide.',
        reward: [{ item: 'menthe', qty: 2 }],
      },
      {
        id: 'sbire_landes_2', x: 9, y: 9, dir: 'down', kind: 'trainer', sight: 4, style: 'sbire_f', name: 'Sbire de la Team Tisane',
        team: ['B16', 'B08'],
        intro: ['Sbire : Halte ! Ce rocher n\'est pas une peña ! C\'est... une salle de méditation. Interdite au public !'],
        win: ['Sbire : Bon, c\'est une peña. Mais on y sert de l\'infusion de thym maintenant.'],
        after: 'Sbire : La Gourou est au fond, derrière le comptoir. Elle a rebaptisé l\'endroit « Peña Zen ».',
        reward: [{ item: 'sirop_miel_gingembre', qty: 1 }],
      },
      KO('ko_landes_1', 38, 36, 'right', 'ko_c', 'Festayre', [
        ['Festayre : La fête de la Bastide est annulée... Trois jours que je m\'entraîne à chanter, pour rien.', 'Festayre : Je me repose. Longtemps.'],
        ['Festayre : Il paraît que dans la peña, il dort une bouteille légendaire. La reine des pastis landais.', 'Festayre : Personne ne l\'a jamais capturée.'],
        ['Festayre : Si tu passes à la Bastide, dis au maire que je suis malade. C\'est presque vrai.'],
      ], { item: 'grand_verre_eau', qty: 1, at: 1 }),
      KO('ko_landes_2', 62, 52, 'left', 'ko_b', 'Campeuse', [
        ['Campeuse : On a fait un feu de camp... puis on s\'est endormis à côté.', 'Campeuse : Le feu, lui, est resté debout.'],
        ['Campeuse : Les bouteilles sauvages viennent se réchauffer près des braises la nuit.'],
      ]),
    ],
    secrets: [
      { x: 60, y: 6, lines: ['La porte de la palombière. Un carnet de chasse : « Lundi : 0 palombe. Mardi : 0 palombe. Mercredi : 1 pigeon (rendu). »'] },
      { x: 16, y: 9, lines: ['Dans le vieux tonneau, un pot de résine et un mot : « Pour Mamie Lou. Ne pas confondre avec le miel. »'], gift: { item: 'sirop_miel_gingembre', qty: 1 } },
      { x: 62, y: 50, lines: ['Les braises du feu de camp. Quelqu\'un y a grillé des châtaignes... et un bouchon de liège.'] },
      { x: 30, y: 21, lines: ['La porte de la ferme de Mamie Lou. Une pancarte : « Ici, on ne sert ni tisane ni eau tiède. Merci. »'] },
    ],
    pickups: [
      { x: 6, y: 34, item: 'hyper_caddie', qty: 1 },
      { x: 40, y: 13, item: 'super_caddie', qty: 3, visible: true },
      { x: 18, y: 52, item: 'glace_pilee', qty: 2 },
      { x: 66, y: 16, item: 'chariot_dore', qty: 1 },
      { x: 34, y: 37, item: 'panier', qty: 4, visible: true },
    ],
    lairs: [
      { x: 44, y: 34, kind: 'fut', label: 'le tonneau du gemmeur', pool: ['B10', 'B19', 'B07'], aged: [8, 30] },
      { x: 64, y: 32, kind: 'fut', label: 'le tonneau oublié', pool: ['B10', 'B08', 'B19'], aged: [12, 35] },
    ],
  };
}

// =====================================================================
// Peña secrète : 30 × 20, sous le rocher. Repaire de la Gourou, et d'une bouteille légendaire.
// =====================================================================
export function buildPena(POOLS) {
  const W = 30, H = 20;
  const g = grid(W, H, 'c');
  rect(g, 0, 0, W, 2, 'W'); rect(g, 0, H - 1, W, 1, 'W'); rect(g, 0, 0, 1, H, 'W'); rect(g, W - 1, 0, 1, H, 'W');
  for (const x of [4, 9, 20, 25]) put(g, x, 1, 'k');
  // Comptoir et étagères au fond
  rect(g, 3, 2, 24, 1, 'Z'); rect(g, 6, 5, 18, 1, 'Q'); put(g, 14, 5, 'c'); put(g, 15, 5, 'c');
  // Casiers à bouteilles (rencontres) et tables de la peña
  rect(g, 2, 8, 5, 6, 'r'); rect(g, 23, 8, 5, 6, 'r');
  for (const [x, y] of [[10, 9], [19, 9], [10, 13], [19, 13]]) put(g, x, y, 't');
  for (const [x, y] of [[1, 3], [28, 3], [1, 16], [28, 16], [2, 17], [27, 17]]) put(g, x, y, 'b');
  // Tapis rouge de l'entrée au comptoir
  rect(g, 14, 6, 2, 13, 'R');
  rect(g, 14, H - 1, 2, 1, 'D');
  return {
    name: 'Peña secrète',
    dark: true,
    aged: true,
    encounters: { r: POOLS.pena },
    rows: rows(g),
    start: { x: 14, y: 17 },
    warps: {
      '14,19': { map: 'landes', x: 8, y: 5, dir: 'down' },
      '15,19': { map: 'landes', x: 9, y: 5, dir: 'down' },
    },
    npcs: [
      {
        id: 'sbire_pena_1', x: 8, y: 11, dir: 'right', kind: 'trainer', sight: 4, style: 'sbire', name: 'Sbire de la Team Tisane',
        team: ['B06', 'B08', 'B16'],
        intro: ['Sbire : Bienvenue à la Peña Zen ! Ici, on chuchote, on infuse, et on ne boit RIEN de fort !'],
        win: ['Sbire : Ce n\'était pas très zen, ça.'],
        reward: [{ item: 'hyper_caddie', qty: 1 }],
      },
      {
        id: 'verveine_pena', x: 21, y: 11, dir: 'left', kind: 'trainer', sight: 4, style: 'verveine', name: 'Sœur Verveine', levelBonus: 2, boss: true,
        team: ['B08', 'B03', 'C20'],
        intro: ['Verveine : Encore toi ?! La Gourou a besoin de calme pour sa grande infusion.', 'Verveine : Cette fois, j\'ai fait macérer mes bouteilles toute la nuit !'],
        win: ['Verveine : Macérées pour rien... J\'arrête. Je retourne au cognac. En secret.'],
        after: 'Verveine : Si la Gourou perd encore, je crois que je vais ouvrir un bar. Un vrai.',
        reward: [{ item: 'chariot_dore', qty: 1 }],
      },
      {
        id: 'gourou_pena', x: 14, y: 4, dir: 'down', kind: 'trainer', sight: 0, style: 'camomille', name: 'Gourou Camomille', levelBonus: 4, boss: true, hideWhenBeaten: true,
        requires: ['verveine_pena'],
        requiresMsg: ['Gourou Camomille : Sœur Verveine veille sur ma méditation. Va d\'abord la voir... ou plutôt, ne va pas la voir.'],
        team: ['B05', 'C15', 'C20'],
        unlocks: 'pena_liberee',
        intro: [
          'Gourou Camomille : Tu m\'as suivie jusqu\'ici ? Dans cette peña, j\'ai trouvé la paix. Et une cuve de 3 000 litres à remplir de tisane.',
          'Gourou Camomille : Quand la Bastide boira mon infusion à la place de son Armagnac, la fête sera enfin... tiède.',
          'Gourou Camomille : Que l\'ultime infusion commence !',
        ],
        win: [
          'Gourou Camomille : Encore vaincue... Mon infusion est froide. Comme mon cœur.',
          'Gourou Camomille : Garde ta Bastide. Garde ta fête. Le Conseil des 4 Grammes, lui, ne sera pas aussi gentil que moi.',
          'La Gourou disparaît par un soupirail en laissant derrière elle une forte odeur de tilleul.',
          'La Peña est libérée ! La fête de la Bastide va pouvoir reprendre.',
        ],
        reward: [{ item: 'shaker_barman', qty: 1 }, { item: 'hyper_caddie', qty: 2 }],
      },
      {
        id: 'jone_legende', x: 14, y: 3, dir: 'down', kind: 'legend', speciesId: 'B01', level: 42, flag: 'jone_rencontree', showIf: 'pena_liberee',
        lines: ['Derrière le comptoir, une bouteille trône sur un vieux tonneau. Son étiquette bleue brille comme un soleil des Landes.', 'C\'est Jône, la reine des pastis landais ! Elle s\'éveille...'],
      },
    ],
    secrets: [
      { x: 1, y: 3, lines: ['Un tonneau marqué « Peña Lous Pins — fondée en 1978 ». Il sonne creux... et il sent encore l\'anis.'], gift: { item: 'eau', qty: 2 } },
      { x: 27, y: 17, lines: ['Un béret oublié sur un tonneau, avec une plume de palombe. Un vrai béret de festayre.'] },
    ],
    pickups: [
      { x: 2, y: 16, item: 'chariot_dore', qty: 1 },
      { x: 26, y: 15, item: 'super_caddie', qty: 3, visible: true },
    ],
    lairs: [
      { x: 28, y: 3, kind: 'fut', label: 'le fût de la peña', pool: ['B10', 'B19', 'B08', 'B09'], aged: [15, 40] },
    ],
  };
}

// =====================================================================
// Bastide de Saint-Floc : 58 × 44. Place à arcades, église, marché, fronton de pelote, Arènes.
// =====================================================================
export function buildBastide(POOLS) {
  const W = 58, H = 44;
  const g = grid(W, H, '.');
  const rand = rng(5005);
  rect(g, 0, 0, W, 2, '#'); rect(g, 0, H - 2, W, 2, '#'); rect(g, 0, 0, 2, H, '#'); rect(g, W - 2, 0, 2, H, '#');
  // Grand-rue d'ouest en est, puis place centrale en dalles
  road(g, [[0, 22], [56, 22]], '-', 2);
  rect(g, 16, 12, 22, 18, '-');
  rect(g, 25, 19, 4, 4, '~'); // fontaine
  rect(g, 26, 20, 2, 2, '~');
  // Maisons à arcades autour de la place
  rect(g, 16, 5, 6, 5, 'h'); put(g, 18, 9, 'd');
  rect(g, 24, 4, 7, 6, 'h'); put(g, 27, 9, 'd'); // église
  rect(g, 33, 5, 5, 5, 'h'); put(g, 35, 9, 'd');
  rect(g, 8, 13, 6, 5, 'h'); put(g, 10, 17, 'd'); // auberge
  rect(g, 8, 26, 6, 5, 'h'); put(g, 10, 26, 'd');
  rect(g, 17, 32, 6, 5, 'h'); put(g, 19, 32, 'd');
  rect(g, 29, 32, 6, 5, 'h'); put(g, 31, 32, 'd'); // mairie
  // Étals du marché sur la place
  for (const [x, y] of [[18, 14], [21, 14], [32, 14], [35, 14], [18, 27], [35, 27]]) put(g, x, y, '%');
  for (const [x, y] of [[17, 12], [37, 12], [17, 29], [37, 29], [24, 18], [30, 18]]) put(g, x, y, 'l');
  for (const [x, y] of [[23, 24], [30, 24]]) put(g, x, y, 'B');
  // Fronton de pelote basque (mur) et son terrain
  rect(g, 4, 34, 10, 1, 'W'); rect(g, 4, 35, 10, 5, ':');
  // Arènes, à l'est : enceinte de pierre, entrée au sud
  rect(g, 42, 6, 12, 12, 'W'); put(g, 47, 17, 'D'); put(g, 48, 17, 'D');
  rect(g, 47, 18, 2, 4, '-');
  put(g, 44, 17, 'k'); put(g, 51, 17, 'k');
  // Vignes du Floc au sud-est (rencontres)
  vines(g, 40, 28, 15, 12);
  rect(g, 3, 4, 10, 7, ',');
  scatter(g, '#', 40, rand, [2, 2, W - 4, H - 4], 1);
  scatter(g, 'f', 30, rand, [2, 2, W - 4, H - 4], 0);
  put(g, 4, 21, 's'); put(g, 45, 21, 's'); put(g, 14, 33, 's'); put(g, 53, 24, 's');
  return {
    name: 'Bastide de Saint-Floc',
    outdoor: true,
    encounters: { ',': POOLS.bastide },
    rows: rows(g),
    start: { x: 1, y: 22 },
    heal: { x: 11, y: 18 },
    signs: {
      '4,21': "« Bastide de Saint-Floc ». Sa place à arcades, son marché, ses Arènes. Fête patronale : ANNULÉE (signé : le Maire).",
      '45,21': "↑ Arènes de Saint-Floc. Courses landaises les jours de fête. Le Président des Fêtes, Gaston, y reçoit les défis.",
      '14,33': "Fronton de pelote. « Interdit de jouer avec des bouteilles. » Quelqu'un a rajouté : « pleines ».",
      '53,24': "→ Col des Quatre Vents et Palais du Conseil des 4 Grammes. Réservé aux titulaires du Béret d'Or.",
    },
    gates: [
      { x: 56, y: 22, flag: 'beaten_champion_zone_5', msg: "Une barrière et un panneau : « Conseil des 4 Grammes. Accès réservé aux titulaires du Béret d'Or. » Gaston, aux Arènes, le décerne." },
      { x: 56, y: 23, flag: 'beaten_champion_zone_5', msg: "Une barrière et un panneau : « Conseil des 4 Grammes. Accès réservé aux titulaires du Béret d'Or. » Gaston, aux Arènes, le décerne." },
    ],
    warps: {
      '0,22': { map: 'landes', x: 70, y: 40, dir: 'left' },
      '0,23': { map: 'landes', x: 70, y: 41, dir: 'left' },
      '47,17': { map: 'arenes', x: 13, y: 19, dir: 'up' },
      '48,17': { map: 'arenes', x: 14, y: 19, dir: 'up' },
    },
    facade: { x: 42, y: 6, w: 12, h: 11, label: 'ARÈNES' },
    labels: [
      { x: 27.5, y: 3.4, text: 'ÉGLISE', color: '#5a5a6a' },
      { x: 11, y: 12.4, text: 'AUBERGE', color: '#6e3a1a' },
      { x: 32, y: 31.4, text: 'MAIRIE', color: '#2a4a7a' },
    ],
    npcs: [
      { id: 'aubergiste', x: 11, y: 18, dir: 'down', kind: 'healer', style: 'aubergiste', name: 'Aubergiste',
        line: 'Aubergiste : Une assiette de magret pour toi, un grand verre d\'eau pour tes bouteilles. Tout le monde repart en forme !' },
      { id: 'epiciere_bastide', x: 21, y: 15, dir: 'down', kind: 'shop', style: 'marchande', name: 'Marchande du marché' },
      { id: 'maire', x: 31, y: 31, dir: 'down', kind: 'quest', style: 'maire', name: 'Monsieur le Maire', quest: 'fete_bastide' },
      { id: 'cuisiniere', x: 9, y: 25, dir: 'down', kind: 'quest', style: 'cuisiniere', name: 'Tante Fernande', quest: 'garbure' },
      { id: 'cure_bastide', x: 27, y: 10, dir: 'down', kind: 'talk', style: 'pretre', name: 'Curé de Saint-Floc',
        lines: ['Curé : Les cloches sonnent pour la fête depuis trois siècles. Cette année, elles se taisent.', 'Curé : On raconte que la Gourou Camomille a remplacé l\'Armagnac de la fête par de la tisane. Sacrilège !'] },
      {
        id: 'pelotari', x: 9, y: 37, dir: 'up', kind: 'trainer', sight: 4, style: 'pelotari', name: 'Pelotari Xabi',
        team: ['B04', 'B16'],
        intro: ['Xabi : Au fronton, je renvoie tout. Les balles, les insultes, et les bouteilles adverses !'],
        win: ['Xabi : Tu as un sacré revers. On rejoue quand tu veux.'],
        after: 'Xabi : Gaston, aux Arènes, il esquive tout. Comme une vache landaise. Mais avec un béret.',
        reward: [{ item: 'hyper_caddie', qty: 1 }],
      },
      {
        id: 'bandera_2', x: 40, y: 23, dir: 'left', kind: 'trainer', sight: 5, style: 'bandera', name: 'Clarinette de banda',
        team: ['B14', 'B11'],
        intro: ['Clarinette : Tant que la fête est annulée, on fait des duels. C\'est presque aussi bruyant.'],
        win: ['Clarinette : Tu joues juste, toi. Pas comme le trompettiste.'],
        after: 'Clarinette : Gaston attend aux Arènes. Mais il ne se battra que si la fête reprend.',
        reward: [{ item: 'ginger_beer', qty: 2 }],
      },
      {
        id: 'vigneron_floc', x: 39, y: 33, dir: 'right', kind: 'trainer', sight: 4, style: 'vendangeur', name: 'Vigneron du Floc',
        team: ['B12', 'B19'],
        intro: ['Vigneron : Ces vignes donnent le meilleur Floc de Gascogne. Et toi, tu donnes quoi ?'],
        win: ['Vigneron : Un Floc, c\'est un mélange : jus de raisin et Armagnac. Ta victoire aussi : talent et chance.'],
        after: 'Vigneron : Les Floc sauvages se cachent dans mes rangs de vigne. Sers-toi, mais avec modération.',
        reward: [{ item: 'jus_de_fruits', qty: 2 }],
      },
      KO('ko_bastide_1', 45, 26, 'left', 'ko_d', 'Festayre déçue', [
        ['Festayre : Trois jours de fête annulés... J\'avais repassé mon foulard rouge pour rien.'],
        ['Festayre : Si quelqu\'un chasse la Gourou de la peña, la fête reprend. C\'est le Maire qui l\'a dit.'],
      ]),
    ],
    secrets: [
      { x: 25, y: 19, lines: ['La fontaine de la place. Au fond, des centaines de bouchons de liège jetés en faisant un vœu.'], gift: { item: 'eau_gazeuse', qty: 2 } },
      { x: 4, y: 34, lines: ['Le mur du fronton porte des siècles de traces de pelote... et un cœur gravé : « X + la pelote, pour toujours ».'] },
    ],
    pickups: [
      { x: 52, y: 4, item: 'hyper_caddie', qty: 2 },
      { x: 5, y: 9, item: 'super_caddie', qty: 2, visible: true },
      { x: 54, y: 38, item: 'chariot_dore', qty: 1 },
    ],
  };
}

// =====================================================================
// Arènes de Saint-Floc : 28 × 22, piste de sable, gradins, et le champion du Terroir.
// =====================================================================
export function buildArenes(POOLS) {
  const W = 28, H = 22;
  const g = grid(W, H, ':');
  rect(g, 0, 0, W, 1, 'W'); rect(g, 0, H - 1, W, 1, 'W'); rect(g, 0, 0, 1, H, 'W'); rect(g, W - 1, 0, 1, H, 'W');
  // Gradins (bancs) tout autour de la piste
  rect(g, 1, 1, W - 2, 2, 'B'); rect(g, 1, 1, 2, H - 4, 'B'); rect(g, W - 3, 1, 2, H - 4, 'B');
  rect(g, 1, H - 3, 11, 2, 'B'); rect(g, 16, H - 3, 11, 2, 'B');
  rect(g, 13, H - 1, 2, 1, 'D');
  rect(g, 12, H - 3, 4, 2, '-');
  // Piste : barrières de protection (talanquères)
  for (const x of [5, 9, 18, 22]) put(g, x, 6, 'F');
  for (const x of [5, 22]) put(g, x, 14, 'F');
  return {
    name: 'Arènes de Saint-Floc',
    outdoor: true,
    rows: rows(g),
    start: { x: 13, y: 19 },
    warps: {
      '13,21': { map: 'bastide', x: 47, y: 18, dir: 'down' },
      '14,21': { map: 'bastide', x: 48, y: 18, dir: 'down' },
    },
    npcs: [
      {
        id: 'ecarteur_1', x: 7, y: 11, dir: 'right', kind: 'trainer', sight: 4, style: 'ecarteur', name: 'Écarteur Pantxo',
        team: ['B10', 'B19', 'B13'], boss: true,
        intro: ['Pantxo : Écarteur de la course landaise ! J\'esquive les vaches depuis vingt ans. Tes bouteilles, c\'est du gâteau.'],
        win: ['Pantxo : Écarté... par une bouteille. Ma carrière est finie. Ou pas.'],
        after: 'Pantxo : Gaston ne t\'affrontera qu\'après nous deux. C\'est la tradition.',
        reward: [{ item: 'hyper_caddie', qty: 1 }],
      },
      {
        id: 'ecarteur_2', x: 20, y: 11, dir: 'left', kind: 'trainer', sight: 4, style: 'ecarteuse', name: 'Sauteuse Maïté',
        team: ['B11', 'B14', 'B19'], boss: true,
        intro: ['Maïté : Je saute par-dessus les vaches. En saut périlleux. Avec un béret. Tu crois m\'impressionner ?'],
        win: ['Maïté : Réception ratée. C\'est bien la première fois.'],
        after: 'Maïté : Gaston t\'attend au centre. Bonne chance, il a gagné quarante courses.',
        reward: [{ item: 'chariot_dore', qty: 1 }],
      },
      {
        id: 'champion_zone_5', x: 13, y: 4, dir: 'down', kind: 'champion', style: 'gaston', name: 'Gaston, Président des Fêtes',
        requires: ['gourou_pena', 'ecarteur_1', 'ecarteur_2'],
        requiresMsg: [
          'Gaston : Hé ! Doucement, petit. Ici on ne se bat qu\'en jour de fête.',
          'Gaston : Et pas de fête tant que la Team Tisane occupe la peña de la forêt. Chasse la Gourou, puis bats mes deux écarteurs. Après, on parlera.',
        ],
        intro: [
          'Gaston : La fête reprend, les bandas jouent, la Bastide chante... grâce à toi !',
          'Gaston : Je suis Gaston, Président des Fêtes de Saint-Floc. Quarante courses landaises, jamais touché.',
          'Gaston : Le Béret d\'Or se gagne aux Arènes. En piste !',
        ],
        win: [
          'Gaston : Touché ! Pour la première fois de ma vie... et j\'en suis fier.',
          'Gaston : Ce Béret d\'Or est à toi. Porte-le droit, et bois toujours avec modération.',
          'Gaston : Le Conseil des 4 Grammes a entendu parler de toi. Leur Palais est au sommet du Col des Quatre Vents, à l\'est de la Bastide : la barrière est levée pour toi.',
        ],
        after: 'Gaston : Ce soir, c\'est la fête ! Avec de l\'eau pour ceux qui rentrent. On ne conduit jamais après avoir bu.',
        pool: ['B19', 'B07', 'B10', 'C28'],
      },
    ],
    secrets: [
      { x: 13, y: 2, lines: ['La loge présidentielle. Une affiche jaunie : « Course landaise de 1962 — Gaston, 8 ans, mascotte officielle ».'] },
    ],
    pickups: [
      { x: 23, y: 17, item: 'super_caddie', qty: 2, visible: true },
    ],
  };
}
