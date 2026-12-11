// Cartes en tuiles (16 px). Une ligne = une rangée.
// Légende :
//   #  arbre (bloquant)            .  herbe              =  chemin
//   ,  rayon / herbe haute (rencontres)                  ~  eau (bloquant)
//   h  mur de maison (bloquant)    d  porte (bloquant)   s  panneau (bloquant, lisible)
//   f  fleurs                      F  clôture (bloquant) l  lanterne (bloquant)
//   B  banc (bloquant)             C  caisse enregistreuse (bloquant)
//   W  mur de pierre (bloquant)    k  bougie murale (bloquant)  D  porte de cave (passage)
//   c  dalles de cave              r  casiers à bouteilles (rencontres)
//   R  tapis rouge                 b  tonneau (bloquant)        t  table de dégustation (bloquant)
import { drawGround, drawAbove, TERRAIN_TILES, ON_GRASS } from './terrain.js';
import { buildVignoble, buildHalles, buildChais, buildDistillerie } from './bigmaps.js';
import { buildLandes, buildPena, buildBastide, buildArenes } from './gascogne.js';
import { buildCol, buildPalais } from './conseil.js';

export const TILE = 16;

// Tables de rencontres. `zone` : bouteilles de base de zones.json (répartition d'origine) ;
// `base` : liste de base pour les zones hors zones.json ; `extras` : bouteilles bonus, plus rares.
const POOLS = {
  supermarche: { zone: 'supermarche', extras: ['B02', 'B12', 'B13', 'B17'] },
  cave: { zone: 'cave_a_vin', extras: ['B19', 'B10', 'B14', 'B08'] },
  parking: { base: ['B15', 'B20', 'B05'], extras: ['B14', 'B02', 'B18'] },
  urbex: { base: ['B08', 'B03', 'B16'], extras: ['B10', 'B07', 'B06'] },
  bar: { base: ['B06', 'B17', 'B18', 'B04'], extras: ['B07', 'B16', 'B01'] },
  camp: { base: ['B15', 'B12', 'B13', 'B20'], extras: ['B19', 'B11', 'B05'] },
  ruelle: { zone: 'bar', extras: ['B02', 'B03', 'B05', 'B14'] },
  vignoble: { base: ['B12', 'B13', 'B19', 'B20'], extras: ['B11', 'B14', 'B10', 'B09'] },
  tournesol: { base: ['B19', 'B20', 'B15'], extras: ['B10', 'B12'] },
  oubliee: { base: ['B07', 'B08', 'B10', 'B19', 'B13'], extras: ['B09', 'B11', 'B12'] },
  chais: { zone: 'distillerie', extras: ['B05', 'B06', 'B07', 'B16'] },
  distillerie: { zone: 'distillerie', extras: ['B07', 'B10', 'B16', 'B06'] },
  parc: { base: ['B15', 'B05', 'B12', 'B20'], extras: ['B17', 'B06', 'B02'] },
  landes: { base: ['B19', 'B12', 'B20', 'B13', 'B07'], extras: ['B10', 'B11', 'B18', 'B16'] },
  pena: { base: ['B10', 'B19', 'B07', 'B08'], extras: ['B09', 'B18', 'B17'] },
  bastide: { base: ['B19', 'B12', 'B13', 'B14'], extras: ['B10', 'B11', 'B04'] },
  col: { base: ['B07', 'B08', 'B16', 'B04', 'B06'], extras: ['B10', 'B11', 'B09'] },
};

// Route des Cuves : trois bandes de 16 colonnes (ouest | route | est) assemblées ligne à ligne.
const ROUTE_WEST = [
  '################',
  '#YYYYYY..YYYYY##',
  '#Yuuuxqquuuuuo##',
  '#Yuouuqquuxuuuq#',
  '#Yuuuuqquuuuuuq#',
  '#YYxYYqqYYYxYYq#',
  '#qqqqqqqqqqqqqq#',
  '#qooqqquuuuqqqqq',
  '#qqqquuuuuuxqqq#',
  '#Yuuuuuxuuuuuuq#',
  '#Yuuxuuuuuoouuq#',
  '#YYYYYYYYYYYYYq#',
  '#LLLLLLLLLLLLLq#',
  '#Paaaaaaaaaaaaa#',
  '#aVaVaVaaawwwwa#',
  '#aaaaaaaaaaaaaa=',
  '#aVawwaVawwaKaa#',
  '#awwwwaaawwwwaa#',
  '#aaaaaaaaaaaaaa#',
  '#aKawwaVawwaVaa#',
  '#awwwwaaawwwwaa#',
  '#aaaaaaaaaaaaaa#',
  '#aVawwaKawwaVaa#',
  '#awwwwaaawwwwaa#',
  '#aaaaaaaaaaaaaa#',
  '#LLLLLLLLLLLLLL#',
  '################',
  '################',
  '################',
  '################',
];
const ROUTE_CENTER = [
  '#######==#######',
  '######.==.######',
  '#####f.==.f#####',
  '####l..==..l####',
  '###b...==...b###',
  '##ff...==...ff##',
  '##F....==....F##',
  '....f..==.f..F##',
  '##F....==.......',
  '##Fl...==...lF##',
  '##F...==.....F##',
  '##F..==......F##',
  '##F.==..B.,,,F##',
  '##F.==..,,,,.F##',
  '##Fl==..f..f.F##',
  '======.......F##',
  '##F.==...~~..F##',
  '##F.==...~~..F##',
  '##Fl==.......F##',
  '##F..==....f.F##',
  '##F...==.,,,.F##',
  '##F.f..==,,,.F##',
  '##F....==..B.F##',
  '##Fl...==...lF##',
  '##ff...==...ff##',
  '##.....==.....##',
  '##.f...==...f...',
  '##.....==.....##',
  '##.....==.....##',
  '#######==#######',
];
const ROUTE_EAST = [
  '################',
  '#MMMMMMMMMMMMM##',
  '#MZZZZZZZZZZZM##',
  '#MQQQQQQQQQQQM##',
  '#MzzzzzzzzzzzM##',
  '#MzTzzTzzTzzzM##',
  '#MzzzzzzzzzzzM##',
  '#MzzTzzzzTzzzM##',
  '..zzzzzzzzzzzM##',
  '#MzzzTzzzzzTzM##',
  '#MzzzzzzzzzzzM##',
  '#MMMMM..MMMMMM##',
  '#..............#',
  '#.,,,,..,,,,,..#',
  '#.,,,,..,,,,,..#',
  '#.,,,,..,,,,,..#',
  '#......e.......#',
  '#.,,,,.....,,,.#',
  '#.,,,,..B..,,,.#',
  '#.,,,,.....,,,.#',
  '#..............#',
  '#.,,,,,,,,,,,,.#',
  '#.,,,,,,,,,,,,.#',
  '#..............#',
  '#.ff..ff..ff...#',
  '#..............#',
  '...............#',
  '#..............#',
  '#..............#',
  '################',
];

const KO = (id, x, y, dir, style, name, talks, gift = null) => ({ id, x, y, dir, kind: 'ko', style, name, talks, gift });

export const MAPS = {
  bourg: {
    name: 'Bourg-la-Soif',
    encounters: { ',': POOLS.supermarche }, // terrain vague devant le supermarché
    rows: [
      '#############F==F#############',
      '#,,,,,,,,,,,,,==,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,==,,,,,,,,,,,,,#',
      '#,,,,,,,......==......,,,,,,,#',
      '#,,,,,,,......==......,,,,,,,#',
      '#,,,,,,,..##..==..##..,,,,,,,#',
      '#,,,,,,,..##..==..##..,,,,,,,#',
      '#.............==.............#',
      '#.............==.............#',
      '#####.........s=.........#####',
      '#.............==.............#',
      '#..hhhhh......==......hhhhh..#',
      '#..hhhhh......==......hhhhh..#',
      '#..hhdhh......==......hhdhh..#',
      '#....=........==........=....#',
      '#....====================....#',
      '#.............==.............#',
      '#...~~~~......==.............#',
      '#...~~~~......==.............#',
      '#.............==.............#',
      '##############################',
    ],
    start: { x: 14, y: 16 },
    heal: { x: 24, y: 15 }, // devant la Patronne
    signs: {
      '14,9': "Nord : l'Hyper Soif, le supermarché de Chantal. Au-delà : Route des Cuves, puis la Cave à vin.",
    },
    warps: {
      '14,0': { map: 'supermarche', x: 11, y: 14, dir: 'up' },
      '15,0': { map: 'supermarche', x: 12, y: 14, dir: 'up' },
    },
    arches: [{ x: 14, y: 0, w: 2, label: 'Hyper Soif' }],
    npcs: [
      { id: 'professeur_alambic', x: 6, y: 14, dir: 'down', kind: 'professor' },
      { id: 'patronne', x: 23, y: 14, dir: 'down', kind: 'healer', name: 'Patronne' },
    ],
  },

  supermarche: {
    name: 'Hyper Soif',
    encounters: { y: POOLS.supermarche }, // les rayons
    rows: [
      'HHHHHHHHHHHEEHHHHHHHHHHH',
      'HnnnnnnnnnnnnnnnnnnnnnnH',
      'HjjCCCCCCCCnCCCCCCCCCjjH',
      'HnnnnnnnnnnnnnnnnnnnnnnH',
      'HGGGnSSSSSSnnSSSSSSnGGGH',
      'HnnnnyyyyyynnyyyyyynnnnH',
      'HnnnnyyyyyynnyyyyyynnnnH',
      'HGGGnSSSSSSnnSSSSSSnGGGH',
      'HnnnnyyyyyynnyyyyyynnnnH',
      'HnnnnyyyyyynnyyyyyynnnnH',
      'HOOOnSSSSSSnnSSSSSSnOOOH',
      'HnnnnyyyyyynnyyyyyynnnnH',
      'HnnnnyyyyyynnyyyyyynnnnH',
      'HnnnnnnnnnnnnnnnnnnnnnnH',
      'HjjjnnnnnnnnnnnnnnnnjjjH',
      'HHHHHHHHHHHEEHHHHHHHHHHH',
    ],
    start: { x: 11, y: 14 },
    signs: {},
    warps: {
      '11,15': { map: 'bourg', x: 14, y: 1, dir: 'down' },
      '12,15': { map: 'bourg', x: 15, y: 1, dir: 'down' },
      '11,0': { map: 'route', x: 23, y: 28, dir: 'up' },
      '12,0': { map: 'route', x: 24, y: 28, dir: 'up' },
    },
    // Panneaux suspendus au-dessus des rayons
    labels: [
      { x: 8, y: 4, text: 'BIÈRES', color: '#d9a520' },
      { x: 16, y: 4, text: 'SPIRITUEUX', color: '#4a90c2' },
      { x: 8, y: 7, text: 'VINS', color: '#8a1f3a' },
      { x: 16, y: 7, text: 'CIDRES', color: '#3d8a3a' },
      { x: 8, y: 10, text: 'APÉRO', color: '#e07a10' },
      { x: 16, y: 10, text: 'SIROPS', color: '#c0306a' },
      { x: 2, y: 4, text: 'SURGELÉS', color: '#3a7ad8' },
      { x: 21, y: 4, text: 'GLAÇONS', color: '#3a7ad8' },
      { x: 2, y: 10, text: '-50 %', color: '#d63a3a' },
      { x: 21, y: 10, text: 'PROMO', color: '#d63a3a' },
      { x: 6, y: 2, text: 'CAISSE FERMÉE', color: '#777' },
      { x: 17, y: 2, text: 'CAISSE FERMÉE', color: '#777' },
      { x: 11.5, y: 0, text: 'SORTIE', color: '#2fa84f' },
    ],
    npcs: [
      {
        id: 'chantal_caisse_rapide', x: 11, y: 2, dir: 'down', kind: 'champion', style: 'chantal',
        beatenAt: { x: 10, y: 1, dir: 'right' }, // elle s'écarte une fois battue
        intro: [
          'Chantal : Bonjour, vous avez la carte du magasin ? Non ?',
          "Chantal : Alors ce sera un duel. Personne ne passe ma caisse sans payer l'addition !",
        ],
        win: ["Chantal : Bon... C'est bon pour cette fois. Bonne route vers la Cave à vin !"],
        after: "Chantal : Caisse fermée ! La Route des Cuves, c'est par la sortie au nord.",
      },
      { id: 'vigile', x: 13, y: 13, dir: 'left', kind: 'talk', style: 'vigile', name: 'Vigile',
        lines: ["Vigile : Les bouteilles sortent toutes seules des rayons, ici. Garde ton caddie à portée.", 'Vigile : Et pas de dégustation sauvage dans les allées !'] },
    ],
  },

  route: {
    name: 'Route des Cuves',
    encounters: { w: POOLS.parking, u: POOLS.urbex, z: POOLS.bar, ',': POOLS.camp },
    rows: ROUTE_CENTER.map((c, i) => ROUTE_WEST[i] + c + ROUTE_EAST[i]),
    start: { x: 23, y: 28 },
    signs: {},
    warps: {
      '23,29': { map: 'supermarche', x: 11, y: 1, dir: 'down' },
      '24,29': { map: 'supermarche', x: 12, y: 1, dir: 'down' },
      '23,0': { map: 'vignoble', x: 35, y: 62, dir: 'up' },
      '24,0': { map: 'vignoble', x: 36, y: 62, dir: 'up' },
    },
    arches: [{ x: 23, y: 29, w: 2, label: 'Hyper Soif' }, { x: 23, y: 0, w: 2, label: 'Grand Vignoble' }],
    neons: [{ x: 40, y: 1, text: 'LE DERNIER VERRE' }],
    labels: [
      { x: 8, y: 1, text: 'USINE DÉSAFFECTÉE', color: '#7a7a7a' },
      { x: 8, y: 12, text: 'PARKING ABANDONNÉ', color: '#3a6ad8' },
      { x: 39, y: 12, text: 'CAMP DES VAINCUS', color: '#8a5a2a' },
    ],
    npcs: [
      // talks : conversations successives (une par discussion, puis on boucle). gift : cadeau donné une seule fois.
      {
        // Premier duel du rival : il prend le starter qui contre le tien (npcs.json > starterCounter)
        id: 'kevin_sans_glacon', x: 12, y: 15, dir: 'right', kind: 'trainer', rival: true, sight: 4, style: 'kevin',
        name: 'Kévin Sans-Glaçon', hideWhenBeaten: true,
        intro: [
          "Kévin : Tiens tiens... Le chouchou du Professeur Alambic.",
          "Kévin : Moi c'est Kévin. Sans glaçon, parce que les glaçons, c'est pour les faibles.",
          "Kévin : J'ai pris la bouteille qui bat la tienne. Évidemment. Allez, duel !",
        ],
        win: ["Kévin : Quoi ?! C'est... c'est la faute du parking. Il est en pente.", "Kévin : On se reverra. Et la prochaine fois, je serai servi bien frappé !"],
        after: '',
        reward: [{ item: 'panier', qty: 3 }],
      },
      KO('ko_1', 26, 6, 'left', 'ko_a', 'Bernard', [
        ["Zzz... hein ? Quoi ? C'est déjà l'heure de l'apéro ?", "Bernard : J'avais un Panaché, tu vois. Il m'a panaché la tête.", '(Il se rendort aussitôt.)'],
        ["Bernard : Un conseil, petit : la Heineken, faut la jouer en début de combat. Après, elle est éventée.", 'Bernard : ... comme moi.'],
        ["Bernard : Tu savais que le banc, là, il a une inscription gravée ?", "Bernard : J'ai jamais réussi à la lire. Trop de tournis."],
      ]),
      KO('ko_2', 20, 9, 'right', 'ko_b', 'Sandrine', [
        ['Sandrine : Ne prends jamais le Get 27 en premier... jamais...', "Sandrine : Il a gelé mon cerveau ET mon compte en banque."],
        ['Sandrine : Si tu croises Chantal, sache une chose : elle ne rend pas la monnaie.', "Sandrine : Et elle a TOUJOURS une bouteille en réserve sous la caisse."],
        ["Sandrine : Psst. Dans le supermarché, le bac « -50 % »... il reste un truc au fond.", 'Sandrine : Je l\'aurais bien pris, mais j\'arrive plus à me lever.'],
      ]),
      KO('ko_3', 23, 13, 'left', 'ko_c', 'Gégé du Bouchon', [
        ['Gégé : Hic ! Le Sommelier m\'a dit que mon vin était « bouchonné ».', "Gégé : Alors j'ai mangé le bouchon. Par principe."],
        ['Gégé : Je suis assis là depuis... mardi ? Quel jour on est ?', 'Gégé : ... Ah. Mardi d\'il y a trois semaines, alors.'],
        ["Gégé : Dans la cave, y a un tonneau qui parle. Je te jure.", "Gégé : Frappe dessus, tu verras. Ou alors c'est moi qui parlais tout seul."],
      ]),
      KO('ko_4', 23, 16, 'right', 'ko_d', 'Nadia', [
        ["Nadia : Les casiers de la cave grouillent de grands crus sauvages.", "Nadia : J'ai essayé d'attraper un Louis XIII avec un simple Panier. Grosse erreur."],
        ["Nadia : Bois de l'eau entre deux combats. Fais pas comme moi.", 'Nadia : Tiens, prends ça, moi j\'en ai plus besoin. Enfin si. Mais prends.'],
        ['Nadia : Regarde au fond de la mare. Un truc brille, mais j\'ai pas le courage de me pencher.'],
      ], { item: 'grand_verre_eau', qty: 1 }),
      KO('ko_5', 25, 20, 'left', 'ko_e', 'Thierry Sabre-Raté', [
        ["Thierry : J'ai voulu sabrer un Ruinart... c'est lui qui m'a sabré.", '(Il montre fièrement une petite cicatrice en forme de bulle.)'],
        ["Thierry : Le secret du sabrage, c'est la confiance.", "Thierry : Moi j'en avais trop. De confiance. Et de Ruinart."],
        ["Thierry : On raconte que l'ancienne usine, à l'ouest, était une distillerie.", "Thierry : Le vieux Professeur Alambic y bossait, paraît-il."],
      ]),
      KO('ko_6', 21, 26, 'right', 'ko_a', 'Le Vieux Momo', [
        ['Momo : Bienvenue sur la Route des Cuves, la route des vaincus...', 'Momo : À gauche, le vieux parking et l\'usine. À droite, le camp et un bar fermé depuis des lustres.'],
        ['Momo : Moi, je me repose. Je repars demain. Ou après-demain.', "Momo : Tiens, j'ai trouvé ça sous ma veste. Ça te servira plus qu'à moi."],
        ["Momo : Les gamins comme toi, ils cherchent les paniers perdus partout.", "Momo : Y en a dans toutes les zones. Certains sont cachés, faut appuyer partout où ça brille."],
      ], { item: 'panier', qty: 2 }),
      KO('ko_7', 38, 16, 'right', 'ko_c', 'Riton', [
        ["Riton : Le feu de camp, c'est pour réchauffer les bouteilles. Ou nous. Je sais plus.", "Riton : Touche pas à mes chamallows."],
        ['Riton : Les herbes autour grouillent de vins sauvages. Du Bourgogne, du Tariquet...', 'Riton : Une fois, j\'ai même vu passer un Floc. Il m\'a regardé de haut.'],
        ['Riton : Tu sais pourquoi on est tous là ?', 'Riton : On a tous perdu un combat. Et après, on a perdu le chemin du retour.'],
      ]),
      KO('ko_8', 44, 19, 'left', 'ko_b', 'Josiane Triple-K.O.', [
        ['Josiane : Trois défaites contre Chantal. TROIS.', 'Josiane : Elle a sorti une bouteille, puis une autre, puis une autre...'],
        ['Josiane : Mon erreur ? Je jouais que des Bulles & Soif.', "Josiane : Et les Bulles, ça perd contre le Terroir. Tout le monde sait ça. Sauf moi."],
        ['Josiane : Tu sais quoi ? Je vais réessayer demain.', '(Elle se rendort avec un grand sourire.)'],
      ]),
      KO('ko_9', 35, 23, 'right', 'ko_e', 'Dédé-pas-le-Barman', [
        ["Dédé : Non, je suis pas LE Dédé. Lui, il tient le Bar. Moi, je tiens le sol.", "Dédé : C'est un métier aussi."],
        ['Dédé : Le Dernier Verre servait encore du Jône, avant.', "Dédé : On dit qu'une bouteille légendaire rôde toujours entre les tables."],
        ["Dédé : Derrière le comptoir, il y a l'ardoise de tout le quartier.", 'Dédé : Va lire la mienne. Non, en fait, ne la lis pas.'],
      ]),
      KO('ko_10', 10, 18, 'right', 'ko_d', 'Fabienne Sans-Voiture', [
        ['Fabienne : Je cherche ma voiture... depuis trois jours...', 'Fabienne : Elle est rouge. Ou bleue. Elle a quatre roues, ça j\'en suis sûre.'],
        ["Fabienne : Une des épaves a encore la radio qui marche.", "Fabienne : Elle donne la météo. Ce matin : averses de Kir Royal."],
        ["Fabienne : J'ai trouvé ce Super Caddie sous une voiture. Prends-le, j'ai les mains prises.", '(Ses mains sont vides.)'],
      ], { item: 'super_caddie', qty: 1, at: 2 }),
      KO('ko_11', 6, 8, 'left', 'ko_a', 'Pierrot l\'Ouvrier', [
        ["Pierrot : L'usine, c'était une distillerie. J'y ai bossé vingt ans.", 'Pierrot : Et maintenant j\'y dors. La boucle est bouclée.'],
        ['Pierrot : Il paraît que du whisky rôde encore dans les gravats.', "Pierrot : Et un Trois Rivières. Il a l'air sympa mais il cogne."],
        ["Pierrot : Regarde les vieux fûts. Y a encore le nom du patron dessus.", 'Pierrot : Ça te dira peut-être quelque chose.'],
      ]),
    ],
  },

  ruelle: {
    name: 'Ruelle des Noctambules',
    night: true,
    encounters: { i: POOLS.ruelle },
    rows: [
      'XXXXXXXXXXXXXIIXXXXXXXXXXXXXXXXX',
      'XAppUpppppppppppppppppppUppppApX',
      'XpppppppppiippppiipppppppppppppX',
      'XppppppppppppppppppppppppppppppX',
      'XXXXXXXXXXpppppppppXXXXXXXXXXXpX',
      'XXXXXXXXXXppgppgpppXXXXXXXXXXXpX',
      'XXXXXXXXXXpUppppUppXXXXXXXXXXXpX',
      'XXXXXXXXXXpppppppppXXXXXXXXXXXpX',
      'XiiiiiiiipppppppppppiiiiiiiiippX',
      'XiiiiiiiipppgppgppppiiiiiiiiippX',
      'XiiiiiiiipppppppppppiiiiiiiiipsX',
      'XppppppppApppppppppApppppppppppX',
      'XXXXXXXXXXpppppppppXXXXXXXXXXXpX',
      'XXXXXXXXXXppgppgpppXXXXXXXXXXXpX',
      'XXXXXXXXXXpUppppUppXXXXXXXXXXXpX',
      'XXXXXXXXXXpppppppppXXXXXXXXXXXpp',
      'Xppppppppppppppppppppppppppppppp',
      'XiiiiiiiipppgppgpppppiiiiiiiippX',
      'XiiiiiiiippppppppppppiiiiiiiippX',
      'XiiiiiiiippppppppppppiiiiiiiippX',
      'XiiiiiiiippUppppUppppiiiiiiiippX',
      'XAppppppppppgppgpppppppppppppApX',
      'XppppppppppppppppppppppppppppppX',
      'XXXXXXXXXXXXXIIXXXXXXXXXXXXXXXXX',
    ],
    start: { x: 13, y: 22 },
    heal: { x: 5, y: 17 },
    signs: {
      '30,10': "→ Quai des Chais et Distillerie du Vieil Alambic. Un sbire a ajouté : « Accès réservé aux amateurs de tisane. »",
    },
    warps: {
      '13,23': { map: 'halles', x: 31, y: 1, dir: 'down' },
      '14,23': { map: 'halles', x: 32, y: 1, dir: 'down' },
      '13,0': { map: 'bar', x: 11, y: 16, dir: 'up' },
      '31,15': { map: 'chais', x: 1, y: 20, dir: 'right' },
      '31,16': { map: 'chais', x: 1, y: 21, dir: 'right' },
      '14,0': { map: 'bar', x: 12, y: 16, dir: 'up' },
    },
    neons: [
      { x: 14, y: -0.4, text: 'CHEZ DÉDÉ', color: '#3ad0ff' },
      { x: 5, y: 11.2, text: '✚ PHARMACIE', color: '#3aff7a' },
      { x: 24, y: 11.2, text: 'ÉPICERIE DE NUIT', color: '#ffb03a' },
      { x: 5, y: 3.2, text: 'KARAOKÉ', color: '#ff3a8a' },
      { x: 24, y: 3.2, text: 'HÔTEL ** ', color: '#b07aff' },
    ],
    npcs: [
      { id: 'pharmacienne', x: 5, y: 16, dir: 'down', kind: 'healer', style: 'pharmacienne', name: 'Pharmacienne de garde' },
      { id: 'epicier', x: 24, y: 16, dir: 'down', kind: 'shop', style: 'epicier', name: 'Épicier de nuit' },
      {
        id: 'sbire_tisane_1', x: 10, y: 9, dir: 'right', kind: 'trainer', sight: 5, style: 'sbire', name: 'Sbire de la Team Tisane',
        team: ['B17', 'B05'],
        intro: ['Sbire : Halte ! La Team Tisane confisque tout ce qui pétille, pique ou réchauffe !', 'Sbire : Rends-toi et bois une bonne camomille tiède !'],
        win: ['Sbire : Pfff... Reprends tes affaires. On avait confisqué ça au bar.'],
        after: "Sbire : Gourou Camomille dit que l'eau tiède est l'avenir. Moi, je commence à douter.",
        reward: [{ item: 'citron_vert', qty: 2 }, { item: 'grenadine', qty: 1 }],
      },
      {
        id: 'sbire_tisane_2', x: 18, y: 17, dir: 'left', kind: 'trainer', sight: 6, style: 'sbire', name: 'Sbire de la Team Tisane',
        team: ['B18', 'B06'],
        intro: ['Sbire : Encore un amateur de cocktails ? Ici, on sabote les tireuses à bière !', 'Sbire : Tisane ou défaite, choisis !'],
        win: ['Sbire : Ma verveine... vaincue... Tiens, garde ton angostura, on n\'en voulait pas.'],
        after: "Sbire : On reviendra. Avec du kéfir de courgette.",
        reward: [{ item: 'angostura', qty: 2 }, { item: 'sucre', qty: 2 }],
      },
      { id: 'ko_noctambule', x: 27, y: 21, dir: 'left', kind: 'ko', style: 'ko_c', name: 'Noctambule', talks: [
        ['Noctambule : Le karaoké... j\'ai chanté « Les lacs du Connemara » quatre fois.', 'Noctambule : Personne n\'a applaudi. Même pas moi.'],
        ["Noctambule : Chez Dédé, faut d'abord battre ses employés.", 'Noctambule : Il dit que le patron ne sert pas les débutants.'],
        ["Noctambule : L'épicier échange des ingrédients contre des paniers.", 'Noctambule : Pratique pour le Shaker. Moi je fais que secouer ma tête.'],
      ] },
    ],
  },

  bar: {
    name: 'Bar de Dédé',
    disco: true,
    rows: [
      'MMMMMMMMMMMMMMMMMMMMMMMM',
      'MZZZZZZZZZZZZZZZZZZZZZZM',
      'MmmmmmmmmmmmmmmmmmmmmmmM',
      'MmmmmQQQQQQQQQQQQQQmmmmM',
      'MmmmmmmmmmmmmmmmmmmmmmmM',
      'Mm&m&mmmmmmmmmmmmmm&m&mM',
      'MmmmmmmmmmmmmmmmmmmmmmmM',
      'MJJJmmmmmmmmmmmmmmmmmm@M',
      'Mmmmmmmm00000000mmmmmmmM',
      'Mm&mmmmm00000000mmm&mmmM',
      'Mmmmmmmm00000000mmmmmmmM',
      'Mmmm&mmm00000000mmmmm&mM',
      'M$mmmmmm00000000mmmmmmmM',
      'MmmmmmmmmmmmmmmmmmmmmmmM',
      'Mm&mmmmmmmmmmmmmmmmmm&mM',
      'MmmmmmmmmmmmmmmmmmmmmmmM',
      'MmmmmmmmmmmmmmmmmmmmmmmM',
      'MMMMMMMMMMMEEMMMMMMMMMMM',
    ],
    start: { x: 11, y: 16 },
    signs: {},
    warps: {
      '11,17': { map: 'ruelle', x: 13, y: 1, dir: 'down' },
      '12,17': { map: 'ruelle', x: 14, y: 1, dir: 'down' },
    },
    labels: [
      { x: 11.5, y: 1, text: 'LE SOUS-BOCK D\'OR', color: '#c9a227' },
      { x: 2, y: 7, text: 'DJ', color: '#8a3ad8' },
    ],
    npcs: [
      {
        id: 'dede_barman', x: 11, y: 2, dir: 'down', kind: 'champion', style: 'dede',
        pool: ['B04', 'B06', 'B17', 'B18', 'C38'], // renforts : bouteilles du bar + Get Pe' (équilibré par simulation)
        requires: ['serveuse_lulu', 'videur_tonio', 'dj_mixou'],
        requiresMsg: ["Dédé : Doucement, gamin. Ici, le patron ne sert pas les débutants.", "Dédé : Fais d'abord tes preuves contre mon équipe : Lulu, Tonio et DJ Mixou."],
        intro: [
          "Dédé : Alors comme ça, t'as battu toute mon équipe ? Respect.",
          "Dédé : Moi, je secoue des cocktails depuis trente ans. Voyons si tu tiens le shaker !",
        ],
        win: [
          "Dédé : Ha ! Tu secoues mieux que moi. Ça mérite un Sous-Bock.",
          "Dédé : Et je vais t'apprendre la FUSION : mélanger deux bouteilles au Shaker pour créer un grand cocktail.",
        ],
        after: "Dédé : Le Shaker, c'est dans ton menu Équipe. Ingrédients + Shaker = cocktail. Et pour les fusions, il te faut la 2e bouteille !",
        unlocks: 'fusion',
      },
      {
        id: 'serveuse_lulu', x: 8, y: 14, dir: 'right', kind: 'trainer', sight: 5, style: 'serveuse', name: 'Lulu, serveuse',
        team: ['B17', 'B04'],
        intro: ["Lulu : Bonsoir ! Table pour un ? Ah non, tu viens défier le patron...", 'Lulu : Alors commence par moi, et ne laisse pas de pourboire !'],
        win: ["Lulu : Bien joué ! Tiens, un petit extra de la maison."],
        after: 'Lulu : Le patron est derrière le comptoir. Parle-lui par-dessus, il ne sort jamais de là.',
        reward: [{ item: 'triple_sec', qty: 1 }, { item: 'citron', qty: 1 }],
      },
      {
        id: 'videur_tonio', x: 17, y: 6, dir: 'left', kind: 'trainer', sight: 7, style: 'videur', name: 'Tonio, videur',
        team: ['B07', 'B16'],
        intro: ['Tonio : Hé toi. T\'es sur la liste ?', 'Tonio : Non ? Alors faudra passer sur mon corps. Enfin, sur mes bouteilles.'],
        win: ['Tonio : ... OK. T\'es sur la liste.'],
        after: 'Tonio : Pas de bagarre sur la piste. Sauf les combats de bouteilles, ça c\'est autorisé.',
        reward: [{ item: 'tonic', qty: 2 }],
      },
      {
        id: 'dj_mixou', x: 4, y: 8, dir: 'right', kind: 'trainer', sight: 4, style: 'dj', name: 'DJ Mixou',
        team: ['B18', 'B06', 'B17'],
        intro: ['DJ Mixou : Yo ! Tu bouges pas en rythme, là.', 'DJ Mixou : On va régler ça en mode battle ! Drop the bass... et les bouteilles !'],
        win: ['DJ Mixou : Wow, t\'as le groove. Prends ça, c\'est pour les cocktails du patron.'],
        after: 'DJ Mixou : Le juke-box, au fond ? Il passe que de la musique de combat. Dédé adore.',
        reward: [{ item: 'glace_pilee', qty: 2 }, { item: 'creme', qty: 1 }],
      },
    ],
  },

  cave: {
    name: 'Cave à vin',
    encounters: { r: POOLS.cave },
    dark: true,
    rows: [
      'WWWWWWWWWWWWWWWWWWWW',
      'WWWkWWWWWIIWWWWWkWWW',
      'WbbccccctRRtcccccbbW',
      'WbcrrrrccRRccrrrrccW',
      'WccrrrrccRRccrrrrccW',
      'WccccccccRRccccccccW',
      'WbcrrrrccRRccrrrrcbW',
      'WccrrrrccRRccrrrrccW',
      'WkccccccRRRRcccccckW',
      'WccrrrrccRRccrrrrccW',
      'WbcrrrrccRRccrrrrcbW',
      'WbbccccccRRccccccbbW',
      'WWWWWWWWWDDWWWWWWWWW',
    ],
    start: { x: 9, y: 11 },
    heal: { x: 3, y: 5 },
    signs: {},
    warps: {
      '9,12': { map: 'vignoble', x: 35, y: 4, dir: 'down' },
      '10,12': { map: 'vignoble', x: 36, y: 4, dir: 'down' },
      '9,1': { map: 'halles', x: 31, y: 46, dir: 'up' },
      '10,1': { map: 'halles', x: 32, y: 46, dir: 'up' },
    },
    // Porte arrière : fermée tant qu'Édouard n'est pas battu
    gates: [
      { x: 9, y: 1, flag: 'beaten_sommelier_edouard', msg: "La porte du fond est verrouillée. Le Sommelier Édouard en garde la clé." },
      { x: 10, y: 1, flag: 'beaten_sommelier_edouard', msg: "La porte du fond est verrouillée. Le Sommelier Édouard en garde la clé." },
    ],
    npcs: [
      { id: 'caviste', x: 2, y: 5, dir: 'right', kind: 'healer', style: 'caviste', name: 'Caviste' },
      {
        id: 'sommelier_edouard', x: 9, y: 2, dir: 'down', kind: 'champion', style: 'sommelier',
        intro: [
          'Édouard : Un palais aussi jeune dans ma cave ?',
          'Édouard : Robe, nez, attaque en bouche... Voyons si tu tiens la longueur !',
        ],
        win: ["Édouard : Quelle finale ! Tu as le palais d'un grand dresseur.", "Édouard : Prends la porte derrière moi : le Quartier des Halles, puis la Ruelle des Noctambules, mènent au Bar de Dédé."],
        after: 'Édouard : Reviens quand tu veux déguster. Avec modération, toujours.',
      },
    ],
  },
};

// ---------- Easter eggs et paniers perdus ----------
// secrets : on les découvre en appuyant sur Entrée face à la case. gift : objet donné la première fois.
// pickups : objets au sol. visible = posé et bloquant ; sinon caché (petit scintillement de temps en temps).
const EXTRAS = {
  bourg: {
    secrets: [
      { x: 5, y: 17, lines: ['Tu te penches au-dessus de la mare...', "Ton reflet te fait un clin d'œil. Lui, il a l'air d'avoir un peu trop bu."], gift: { item: 'eau_gazeuse_soin', qty: 1 } },
      { x: 5, y: 13, lines: ['Toc toc...', "Une voix étouffée : « C'est fermé ! Revenez après la sieste ! »"] },
      { x: 24, y: 13, lines: ['Une affichette sur la porte :', '« Fermé pour cause de gueule de bois. Réouverture : quand ça ira mieux. »'] },
      { x: 19, y: 6, lines: ['Une bouteille est coincée dans les branches. Il y a un message dedans :', "« Si tu lis ça, remplis le TeilleDex et rapporte-le au Prof. Signé : le Prof. »"] },
    ],
    pickups: [
      { x: 27, y: 2, item: 'panier', qty: 1, visible: true },
      { x: 1, y: 19, item: 'panier', qty: 2 },
    ],
  },
  supermarche: {
    secrets: [
      { x: 1, y: 4, lines: ['Tout au fond du congélateur, derrière les surgelés...', 'Un Glaçon de collection, taillé en forme de bouteille !'], gift: { item: 'glacon', qty: 1 } },
      { x: 21, y: 10, lines: ['« 3 Paniers pour le prix de 2 ». Il en reste un au fond du bac !'], gift: { item: 'panier', qty: 1 } },
      { x: 13, y: 4, lines: ['Un vieux pack de bière oublié en rayon.', 'Date limite de consommation : 1998. Il a l\'air de le savoir.'] },
      { x: 1, y: 14, lines: ['Un caddie qui grince. Sur la poignée, gravé au canif :', '« Kévin Sans-Glaçon, futur champion ». Tiens, encore lui.'] },
    ],
    pickups: [
      { x: 22, y: 13, item: 'panier', qty: 1, visible: true },
      { x: 1, y: 8, item: 'citron_vert_soin', qty: 1 },
    ],
  },
  route: {
    secrets: [
      { x: 2, y: 14, lines: ["L'autoradio de l'épave grésille encore...", '« ... et à la météo, risque de grosses averses de Kir Royal sur Bourg-la-Soif... »'] },
      { x: 12, y: 19, lines: ['Sur le pare-brise, une contravention jaunie :', '« Stationnement prolongé. Date : 12 mars 1987. »'] },
      { x: 1, y: 9, lines: ['Un tag fraîchement peint sur le mur :', '« KÉVIN SANS-GLAÇON ÉTAIT LÀ ». La peinture coule encore.'] },
      { x: 2, y: 7, lines: ['Un vieux fût rouillé. On lit encore, au pochoir :', '« ALAMBIC & FILS – Distillerie – 1952 ». Le Professeur aurait-il un passé ?'] },
      { x: 38, y: 3, lines: ["L'ardoise du bar, derrière le comptoir :", '« Dédé (pas le Barman) : 4 287 tournées. Momo : 1 café. Josiane : on ne compte plus. »'] },
      { x: 42, y: 3, lines: ['Un juke-box poussiéreux. Tu appuies sur un bouton...', 'Il joue trois notes de musique de combat, puis s\'éteint dans un hoquet.'] },
      { x: 39, y: 16, lines: ['Des chamallows grillent au-dessus du feu.', 'Sur le paquet : « NE PAS TOUCHER – RITON ». Tu n\'y touches pas.'] },
      { x: 24, y: 12, lines: ['Une inscription gravée dans le banc :', '« Ici a dormi le champion du monde de belote. Il dort encore, d\'ailleurs. »'] },
      { x: 25, y: 16, lines: ['Une pièce brille au fond de la mare.', "C'est un vieux jeton de caddie ! Et à côté... une bouteille d'eau gazeuse bien fraîche."], gift: { item: 'eau_gazeuse_soin', qty: 1 } },
    ],
    pickups: [
      { x: 14, y: 24, item: 'panier', qty: 1, visible: true },
      { x: 1, y: 17, item: 'panier', qty: 2 },
      { x: 12, y: 4, item: 'panier', qty: 1, visible: true },
      { x: 2, y: 3, item: 'super_caddie', qty: 1 },
      { x: 44, y: 8, item: 'super_caddie', qty: 1 },
      { x: 46, y: 27, item: 'panier', qty: 1, visible: true },
      { x: 28, y: 25, item: 'panier', qty: 1, visible: true },
    ],
  },
  ruelle: {
    secrets: [
      { x: 1, y: 1, lines: ['Une poubelle qui déborde de bouteilles vides.', 'Sur l\'une d\'elles, un post-it : « Pour Dédé : merci pour la soirée. Signé : tout le quartier. »'] },
      { x: 29, y: 1, lines: ['Au fond de la poubelle, une affiche roulée :', '« GRAND CONCOURS DE KARAOKÉ – 1er prix : un Chariot Doré ». Daté de l\'an dernier. Dommage.'], gift: { item: 'sirop_de_menthe', qty: 1 } },
      { x: 12, y: 5, lines: ['Tu regardes dans la flaque...', 'Les néons s\'y reflètent. On dirait un cocktail géant.'] },
      { x: 19, y: 11, lines: ['Une poubelle de la Team Tisane : remplie de sachets de verveine jamais ouverts.', 'Même eux n\'en boivent pas.'] },
      { x: 30, y: 10, lines: ['Derrière le panneau, un tag discret :', '« Gourou Camomille = Gourou Camomolle ». Signé K.S.G.'] },
    ],
    pickups: [
      { x: 2, y: 22, item: 'panier', qty: 1, visible: true },
      { x: 28, y: 2, item: 'jus_d_orange', qty: 1, visible: true },
      { x: 9, y: 16, item: 'super_caddie', qty: 1 },
      { x: 30, y: 15, item: 'menthe', qty: 2 },
    ],
  },
  bar: {
    secrets: [
      { x: 22, y: 7, lines: ['Le juke-box du bar. Tu glisses une pièce...', '♪ La musique de combat démarre. Toute la salle tape du pied. ♪'], gift: { item: 'espresso', qty: 1 } },
      { x: 1, y: 12, lines: ['Un vieux flipper « TEILLEDEX DELUXE ». Tu lances une bille...', 'TILT ! Record actuel : DÉDÉ, 9 999 990 points.'] },
      { x: 2, y: 5, lines: ['Sous la table, un sous-bock dédicacé :', '« À Dédé, le seul barman qui secoue plus fort que ses clients. — Chantal »'] },
      { x: 2, y: 7, lines: ['Les platines de DJ Mixou. Une étiquette : « NE PAS TOUCHER (sauf pour le drop) ».'] },
    ],
    pickups: [
      { x: 22, y: 16, item: 'panier', qty: 1, visible: true },
      { x: 1, y: 2, item: 'hyper_caddie', qty: 1 },
      { x: 22, y: 2, item: 'blanc_d_oeuf', qty: 1 },
    ],
  },
  cave: {
    secrets: [
      { x: 1, y: 6, lines: ['Tu frappes sur le tonneau. Toc toc.', 'Une voix caverneuse répond : « OCCUPÉ ! »'] },
      { x: 8, y: 2, lines: ["Un carnet de dégustation est posé sur la table :", '« Notes de fruits rouges, de cuir... et de vieille chaussette. Excellent. » — É.'] },
      { x: 18, y: 8, lines: ['Derrière la bougie, une pierre bouge... Dessous, une étiquette ancienne :', '« Château Soif 1787 – Réserve personnelle du Sommelier ». Chut.'] },
    ],
    pickups: [
      { x: 18, y: 5, item: 'panier', qty: 1, visible: true },
      { x: 2, y: 8, item: 'panier', qty: 2 },
    ],
  },
};
for (const [id, extra] of Object.entries(EXTRAS)) Object.assign(MAPS[id], extra);
// Cartes rendues avec le terrain organique (herbe, chemins arrondis, arbres en masse)
MAPS.bourg.outdoor = true;
MAPS.route.outdoor = true;
// Grandes régions générées par code (voir bigmaps.js)
MAPS.vignoble = buildVignoble(POOLS);
MAPS.halles = buildHalles(POOLS);
MAPS.chais = buildChais(POOLS);
MAPS.distillerie = buildDistillerie(POOLS);
// Chapitre 5 : le Terroir Gascon, à l'est du Quai des Chais (la banda bloque la route jusqu'à la défaite de la Gourou)
MAPS.landes = buildLandes(POOLS);
MAPS.pena = buildPena(POOLS);
MAPS.bastide = buildBastide(POOLS);
MAPS.arenes = buildArenes(POOLS);
// Chapitre 6 : le Col des Quatre Vents et le Palais du Conseil, à l'est de la Bastide
MAPS.col = buildCol(POOLS);
MAPS.palais = buildPalais(POOLS);
Object.assign(MAPS.bastide.warps, {
  '57,22': { map: 'col', x: 1, y: 20, dir: 'right' },
  '57,23': { map: 'col', x: 1, y: 21, dir: 'right' },
});
// Stands de mini-jeux (on y joue avec de l'eau et des verres vides)
MAPS.bourg.npcs.push({ id: 'lucas_flip', x: 18, y: 14, dir: 'down', kind: 'arcade', game: 'flip', style: 'bandero', name: 'Lucas',
  lines: ['Lucas : Hé ! Tu sais faire un bottle flip ? Moi j\'en ai réussi douze d\'affilée. Avec de l\'eau, hein.', 'Lucas : Vas-y, essaie ! (Tous les mini-jeux sont aussi dans le menu : Mini-jeux.)'] });
MAPS.bar.npcs.push({ id: 'borne_bar', x: 6, y: 11, dir: 'right', kind: 'arcade', game: 'rythme', style: 'buvette', name: 'Josiane',
  lines: ['Josiane : Le juke-box et le shaker, c\'est ma spécialité. Tu suis le rythme ?'] });
MAPS.bastide.npcs.push({ id: 'forain_bastide', x: 24, y: 26, dir: 'down', kind: 'arcade', game: 'anneaux', style: 'chef_banda', name: 'Forain',
  lines: ['Forain : Approchez, approchez ! Lancer d\'anneaux, chamboule-tout, tir aux bouchons !', 'Forain : Que des bouteilles vides et des verres d\'eau, ici. On garde la tête claire pour viser !'] });
Object.assign(MAPS.chais.warps, {
  '59,20': { map: 'landes', x: 1, y: 28, dir: 'right' },
  '59,21': { map: 'landes', x: 1, y: 29, dir: 'right' },
});
MAPS.chais.npcs.push({
  id: 'chef_banda', x: 57, y: 19, dir: 'down', kind: 'trainer', sight: 0, style: 'chef_banda', name: 'Chef de la banda', boss: true, levelBonus: 2,
  hideWhenBeaten: true, unlocks: 'zone5_ouverte',
  requires: ['gourou_camomille'],
  requiresMsg: [
    'Chef de la banda : Pas question de bouger ! On répète « Paquito » pour la fête de la Bastide.',
    'Chef de la banda : Et puis la Team Tisane traîne dans le coin. Tant que leur Gourou tient la Distillerie, on garde la route.',
  ],
  team: ['B18', 'B19', 'B12'],
  intro: [
    'Chef de la banda : Tu as chassé la Gourou de la Distillerie ? Chapeau ! Enfin... béret.',
    'Chef de la banda : Mais elle a filé au Terroir Gascon, et la fête de la Bastide est annulée. Avant de te laisser passer, montre-moi que tu as le rythme !',
  ],
  win: [
    'Chef de la banda : Quel tempo ! Allez les amis, on libère la route !',
    'La banda s\'écarte en jouant une dernière fois « Paquito ». La route du Terroir Gascon est ouverte !',
  ],
  reward: [{ item: 'hyper_caddie', qty: 2 }],
});
// La Ruelle s'ouvre vers l'est une fois Dédé battu
MAPS.ruelle.gates = [
  { x: 31, y: 15, flag: 'beaten_dede_barman', msg: "Un sbire de la Team Tisane bloque le passage : « Le Quai des Chais, c'est pour ceux qui ont battu Dédé. Et encore. »" },
  { x: 31, y: 16, flag: 'beaten_dede_barman', msg: "Un sbire de la Team Tisane bloque le passage : « Le Quai des Chais, c'est pour ceux qui ont battu Dédé. Et encore. »" },
];

// Cave oubliée : sous l'îlot du Lac du Moulin (accessible quand le lac gèle). Bouteilles vieillies partout.
MAPS.cave_oubliee = {
  name: 'Cave oubliée',
  dark: true,
  aged: true, // les bouteilles sauvages d'ici ont vieilli des années
  rows: [
    'WWWWWWWWWWWWWWWWWWWW',
    'WWkWWWWWWIWWWWWWkWWW',
    'WbbcccccccccccctcbbW',
    'WbcrrrrcccccrrrrccbW',
    'WccrrrrcccccrrrrcccW',
    'WcccccccccbbcccccccW',
    'WkccccccccbbccccccckW'.slice(0, 19) + 'W',
    'WccrrrrcccccrrrrcccW',
    'WbcrrrrcccccrrrrccbW',
    'WbbcccccccccccccccbbW'.slice(0, 19) + 'W',
    'WWWWWWWWWWWWWWWWWWWW',
  ],
  start: { x: 9, y: 2 },
  encounters: { r: POOLS.oubliee },
  warps: { '9,1': { map: 'vignoble', x: 7, y: 49, dir: 'up' } },
  npcs: [],
  signs: {},
  secrets: [
    { x: 15, y: 2, lines: ['Sur la table, un registre couvert de poussière :', '« Cuvée du Lac, mise en fût l\'hiver du Grand Gel. Ne pas ouvrir avant que le lac gèle à nouveau. »', 'Quelqu\'un a ajouté au crayon : « Trop tard. »'], gift: { item: 'hyper_caddie', qty: 1 } },
  ],
  pickups: [
    { x: 17, y: 5, item: 'super_caddie', qty: 2, visible: true },
    { x: 3, y: 5, item: 'angostura', qty: 2 },
  ],
  lairs: [
    { x: 2, y: 2, kind: 'fut', label: 'le vieux fût', pool: ['B07', 'B08', 'B10', 'B09'], aged: [15, 40] },
    { x: 10, y: 5, kind: 'foudre', label: 'le grand foudre', pool: ['B10', 'B09', 'B08', 'B19'], aged: [20, 50] },
    { x: 18, y: 8, kind: 'fut', label: 'le fût du fond', pool: ['B07', 'B13', 'B19', 'B10'], aged: [12, 35] },
    { x: 1, y: 8, kind: 'casier', label: 'le casier', pool: ['B13', 'B12', 'B11', 'B19'], aged: [8, 25] },
  ],
};

// Cachettes : des bouteilles se planquent dans le décor (fûts, comptoir, caisses de consigne…)
Object.assign(MAPS.cave, { lairs: [
  { x: 2, y: 2, kind: 'fut', label: 'le fût de chêne', pool: ['B07', 'B08', 'B10', 'B13', 'B19'], aged: [4, 18] },
  { x: 18, y: 6, kind: 'fut', label: 'le fût de chêne', pool: ['B07', 'B08', 'B10', 'B13'], aged: [4, 18] },
  { x: 17, y: 11, kind: 'fut', label: 'le fût de chêne', pool: ['B13', 'B12', 'B19', 'B11'], aged: [2, 12] },
] });
Object.assign(MAPS.bar, { lairs: [
  { x: 6, y: 3, kind: 'comptoir', label: 'le comptoir', pool: ['B04', 'B06', 'B16', 'B17', 'B18', 'B03'] },
  { x: 16, y: 3, kind: 'comptoir', label: 'le comptoir', pool: ['B04', 'B06', 'B16', 'B17', 'B18', 'B07'] },
] });
Object.assign(MAPS.ruelle, { lairs: [
  { x: 9, y: 11, kind: 'consigne', label: 'la caisse de consigne', pool: ['B15', 'B05', 'B02', 'B20', 'B17'] },
  { x: 19, y: 11, kind: 'consigne', label: 'la caisse de consigne', pool: ['B15', 'B05', 'B14', 'B20'] },
  { x: 29, y: 21, kind: 'consigne', label: 'la caisse de consigne', pool: ['B15', 'B02', 'B03', 'B18'] },
] });
Object.assign(MAPS.route, { lairs: [
  { x: 2, y: 19, kind: 'carcasse', label: 'la carcasse de voiture', pool: ['B15', 'B20', 'B05', 'B14'] },
  { x: 12, y: 16, kind: 'carcasse', label: 'la carcasse de voiture', pool: ['B15', 'B20', 'B02', 'B18'] },
] });
MAPS.halles.lairs = [
  { x: 36, y: 33, kind: 'cagette', label: 'l\'étal', pool: ['B12', 'B20', 'B15', 'B17', 'B14'] },
];

/** Nombre total de secrets (pour le Carnet des curiosités). */
export const SECRET_COUNT = Object.values(MAPS).reduce((n, m) => n + (m.secrets?.length ?? 0), 0);

export const SOLID = new Set([
  '#', '~', 'h', 'd', 's', 'F', 'l', 'B', 'C', 'W', 'k', 'b', 't',
  'V', 'K', 'L', 'x', 'Y', 'o', 'M', 'Z', 'Q', 'T', 'e', 'P', 'S', 'G', 'O', 'H', 'j',
  'X', 'A', 'U', 'J', '@', '$', '&', 'v', '!', '%', 'Æ', 'ø',
]);
export const ENCOUNTER_TILES = new Set([',', 'r', 'y', 'w', 'u', 'z', 'i', '"']);

export function tileAt(map, x, y) {
  return map.rows[y]?.[x] ?? (map.dark ? 'W' : '#');
}

export function isSolid(map, x, y) {
  return SOLID.has(tileAt(map, x, y));
}

export const COLORS = {
  '.': '#6cbe5a', '=': '#d8c08a', ',': '#3f9a48', '~': '#3a7ad8', 'f': '#6cbe5a', 'F': '#6cbe5a',
  '#': '#6cbe5a', 'h': '#b5523b', 'd': '#5a3a22', 's': '#d8c08a', 'l': '#6cbe5a', 'B': '#6cbe5a',
  'C': '#d8c08a', 'W': '#4a3f3a', 'k': '#4a3f3a', 'D': '#d8c08a', 'c': '#6b5a4e', 'r': '#5a4334',
  'R': '#6b5a4e', 'b': '#6b5a4e', 't': '#6b5a4e',
  // Parking, urbex, bar abandonné
  'a': '#55565c', 'w': '#55565c', 'V': '#55565c', 'K': '#55565c', 'P': '#55565c', 'L': '#6cbe5a',
  'q': '#8a8580', 'u': '#7d7872', 'x': '#8a8580', 'Y': '#8a8580', 'o': '#8a8580',
  'M': '#3a2a2a', 'Z': '#4a3628', 'Q': '#4a3628', 'z': '#5e4636', 'T': '#5e4636', 'e': '#6cbe5a',
  // Supermarché
  'p': '#3a3640', 'i': '#3a3640', 'g': '#3a3640', 'U': '#3a3640', 'A': '#3a3640', 'X': '#4a2e2e', 'I': '#4a2e2e',
  'm': '#5a3a26', '0': '#2a1a2e', 'J': '#5a3a26', '@': '#5a3a26', '$': '#5a3a26', '&': '#5a3a26',
  'Æ': '#6b5a4e', 'ø': '#6b5a4e', '¦': '#6b5a4e',
  '+': '#4a4a50', '-': '#b8b0a4', '%': '#b8b0a4',
  'H': '#e8e4dc', 'n': '#f1ede4', 'y': '#f1ede4', 'S': '#f1ede4', 'G': '#f1ede4', 'O': '#f1ede4', 'j': '#f1ede4', 'E': '#f1ede4',
};

/** Dessine les tuiles visibles. */
export function drawMap(ctx, map, camX, camY, w, h, t) {
  const x0 = Math.floor(camX / TILE), y0 = Math.floor(camY / TILE);
  const outside = map.dark ? '#1a1214' : map.outdoor ? '#2f5a2c' : '#1e1a1e';
  ctx.fillStyle = outside;
  ctx.fillRect(0, 0, w, h);
  if (map.outdoor) drawGround(ctx, map, camX, camY, w, h, t);
  for (let y = y0; y <= y0 + Math.ceil(h / TILE); y++) {
    for (let x = x0; x <= x0 + Math.ceil(w / TILE); x++) {
      if (y < 0 || x < 0 || y >= map.rows.length || x >= map.rows[0].length) continue;
      const c = tileAt(map, x, y);
      // En extérieur, le sol organique (herbe, chemins, eau, arbres, maisons) est géré par terrain.js
      if (map.outdoor && TERRAIN_TILES.has(c)) continue;
      drawTile(ctx, map, c, x, y, x * TILE - camX, y * TILE - camY, t, map.outdoor && ON_GRASS.has(c));
    }
  }
  if (map.outdoor) drawAbove(ctx, map, camX, camY, w, h, t);
  for (const a of map.arches ?? []) drawArch(ctx, a, camX, camY);
  if (map.facade) drawFacade(ctx, map.facade, camX, camY);
}

export function drawTile(ctx, map, c, x, y, px, py, t, onGrass = false) {
  if (!onGrass) {
    ctx.fillStyle = COLORS[c] ?? '#000';
    ctx.fillRect(px, py, TILE + 0.05, TILE + 0.05);
  }
  // Bordure de chemin douce : on éclaircit l'herbe qui touche le chemin
  if (c === '=' || c === 'D') {
    ctx.fillStyle = '#cdb27a';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + ((x * 7 + y * 3 + i * 5) % 13), py + ((x * 5 + y * 11 + i * 7) % 13), 1.5, 1.5);
  }
  switch (c) {
    case '#': {
      ctx.fillStyle = '#245a28';
      ctx.beginPath(); ctx.arc(px + 8, py + 8, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2f7a34';
      ctx.beginPath(); ctx.arc(px + 7, py + 6.5, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath(); ctx.arc(px + 5.5, py + 5, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(px + 7, py + 13, 2, 3);
      break;
    }
    case ',': {
      ctx.fillStyle = '#2d7a35';
      const sway = Math.sin(t / 300 + x + y) * 0.8;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(px + 2 + i * 4, py + 14);
        ctx.quadraticCurveTo(px + 3 + i * 4 + sway, py + 8, px + 2.5 + i * 4 + sway * 1.5, py + 3 + (i % 2) * 3);
        ctx.lineTo(px + 4 + i * 4, py + 14);
        ctx.fill();
      }
      break;
    }
    case 'h':
      ctx.fillStyle = '#8a3a2a';
      ctx.fillRect(px, py + 7, TILE, 1);
      break;
    case 's':
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(px + 7, py + 8, 2, 8);
      ctx.beginPath(); ctx.roundRect(px + 2, py + 2, 12, 7, 1.5); ctx.fill();
      ctx.fillStyle = '#f3e3c8';
      ctx.fillRect(px + 4, py + 4, 8, 0.8); ctx.fillRect(px + 4, py + 6, 6, 0.8);
      break;
    case '~':
      ctx.fillStyle = '#6aa0f0';
      ctx.fillRect(px + ((t / 200 + x * 3) % 12), py + 6, 4, 1);
      ctx.fillRect(px + ((t / 260 + x * 5) % 12), py + 11, 3, 1);
      break;
    case 'f': {
      const colors = ['#f4d23a', '#f06a8a', '#ffffff', '#b07ae0'];
      for (let i = 0; i < 4; i++) {
        const fx = px + 3 + ((x * 5 + i * 7) % 10), fy = py + 3 + ((y * 7 + i * 5) % 10);
        ctx.fillStyle = '#3f9a48'; ctx.fillRect(fx - 0.3, fy + 1, 0.8, 2.5);
        ctx.fillStyle = colors[(x + y + i) % 4];
        ctx.beginPath(); ctx.arc(fx, fy, 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f9e27a'; ctx.beginPath(); ctx.arc(fx, fy, 0.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'F': // clôture en bois
      ctx.fillStyle = '#8a5a2a';
      ctx.fillRect(px + 6, py + 2, 4, 14);
      ctx.fillStyle = '#a8743a';
      ctx.fillRect(px + 6.5, py + 2, 3, 13);
      ctx.fillStyle = '#7a4a1e';
      ctx.fillRect(px + 2, py + 5, 12, 2);
      ctx.fillRect(px + 2, py + 11, 12, 2);
      break;
    case 'l': { // lanterne allumée
      ctx.fillStyle = '#3a3a40';
      ctx.fillRect(px + 7, py + 5, 2, 11);
      ctx.fillRect(px + 5, py + 15, 6, 1);
      const glow = 0.6 + Math.sin(t / 300 + x) * 0.1;
      const g = ctx.createRadialGradient(px + 8, py + 4, 0, px + 8, py + 4, 10);
      g.addColorStop(0, `rgba(255,220,130,${glow})`); g.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = g; ctx.fillRect(px - 4, py - 6, 24, 20);
      ctx.fillStyle = '#3a3a40'; ctx.fillRect(px + 5, py + 1, 6, 1);
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(px + 5.5, py + 2, 5, 4);
      break;
    }
    case 'B': // banc
      ctx.fillStyle = '#7a4a1e';
      ctx.fillRect(px + 2, py + 11, 1.5, 4); ctx.fillRect(px + 12.5, py + 11, 1.5, 4);
      ctx.fillStyle = '#a8743a';
      ctx.fillRect(px + 1, py + 8, 14, 3);
      ctx.fillRect(px + 1, py + 4, 14, 2.5);
      break;
    case 'C': { // caisse de supermarché
      ctx.fillStyle = '#c8ccd2'; ctx.beginPath(); ctx.roundRect(px + 1, py + 6, 14, 10, 1.5); ctx.fill();
      ctx.fillStyle = '#2a2a30'; ctx.fillRect(px + 2, py + 7.5, 12, 3); // tapis roulant
      ctx.fillStyle = '#4a4a50'; for (let i = 0; i < 4; i++) ctx.fillRect(px + 2 + ((i * 3 + t / 120) % 12), py + 7.5, 0.6, 3);
      ctx.fillStyle = '#3a3a40'; ctx.fillRect(px + 9, py + 1, 5, 5);
      ctx.fillStyle = '#7ad87a'; ctx.fillRect(px + 9.8, py + 1.8, 3.4, 1.8); // écran
      ctx.fillStyle = '#d63a3a'; ctx.fillRect(px + 1, py + 13, 14, 1.2);
      break;
    }
    case 'W': case 'k': { // mur de pierre
      ctx.fillStyle = '#3e3430';
      for (let r = 0; r < 4; r++) {
        const off = r % 2 ? 4 : 0;
        for (let i = -1; i < 3; i++) {
          ctx.fillStyle = (x + y + r + i) % 3 ? '#574a43' : '#4e423c';
          ctx.fillRect(px + off + i * 8 + 0.5, py + r * 4 + 0.5, 7, 3);
        }
      }
      if (c === 'k') {
        ctx.fillStyle = '#e8e0c8'; ctx.fillRect(px + 7, py + 8, 2, 5);
        ctx.fillStyle = '#7a5a2a'; ctx.fillRect(px + 5, py + 13, 6, 1.5);
        const fl = Math.sin(t / 90 + x) * 0.5;
        ctx.fillStyle = '#ffcc55'; ctx.beginPath(); ctx.ellipse(px + 8 + fl * 0.3, py + 6.5, 1.3, 2.2 + fl * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.ellipse(px + 8, py + 7, 0.6, 1, 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'c': case 'b': case 't': case 'D': case 'R':
      if (c !== 'D') { // dalles
        ctx.strokeStyle = 'rgba(30,20,15,.35)'; ctx.lineWidth = 0.5;
        ctx.strokeRect(px + 0.25, py + 0.25, 7.75, 7.75); ctx.strokeRect(px + 8, py + 8, 7.75, 7.75);
        ctx.strokeRect(px + 8, py + 0.25, 7.75, 7.75); ctx.strokeRect(px + 0.25, py + 8, 7.75, 7.75);
      }
      if (c === 'R') {
        ctx.fillStyle = '#8a1f2a'; ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = '#d4af37'; ctx.fillRect(px, py, 1, TILE); ctx.fillRect(px + 15, py, 1, TILE);
        ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(px + 4, py + 4, 8, 8);
      } else if (c === 'b') { // tonneau
        ctx.fillStyle = '#7a4a22'; ctx.beginPath(); ctx.ellipse(px + 8, py + 9, 7, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9a6030'; ctx.beginPath(); ctx.ellipse(px + 8, py + 9, 5, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(px + 3, py + 4); ctx.lineTo(px + 3, py + 14); ctx.moveTo(px + 13, py + 4); ctx.lineTo(px + 13, py + 14); ctx.stroke();
        ctx.fillStyle = '#5a3416'; ctx.beginPath(); ctx.arc(px + 8, py + 9, 1.2, 0, Math.PI * 2); ctx.fill();
      } else if (c === 't') { // table de dégustation
        ctx.fillStyle = '#5a3416'; ctx.beginPath(); ctx.roundRect(px + 1, py + 5, 14, 8, 2); ctx.fill();
        ctx.fillStyle = '#7a4a22'; ctx.beginPath(); ctx.roundRect(px + 1, py + 4, 14, 6, 2); ctx.fill();
        ctx.fillStyle = 'rgba(230,240,248,.9)'; ctx.fillRect(px + 4, py + 2, 2, 4); ctx.fillRect(px + 10, py + 2, 2, 4);
        ctx.fillStyle = '#8a1f2a'; ctx.fillRect(px + 4, py + 4, 2, 2); ctx.fillRect(px + 10, py + 4, 2, 2);
      }
      break;
    case 'r': { // casiers à bouteilles (zone de rencontres)
      ctx.fillStyle = '#4a3226';
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = '#7a5236'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py); ctx.lineTo(px + 16, py + 16); ctx.moveTo(px + 16, py); ctx.lineTo(px, py + 16);
      ctx.moveTo(px + 8, py); ctx.lineTo(px + 16, py + 8); ctx.moveTo(px, py + 8); ctx.lineTo(px + 8, py + 16);
      ctx.moveTo(px + 8, py); ctx.lineTo(px, py + 8); ctx.moveTo(px + 16, py + 8); ctx.lineTo(px + 8, py + 16);
      ctx.stroke();
      // Culs de bouteilles
      const glass = ['#2a3a1e', '#5a0f22', '#c8b860', '#1e2a1a'];
      for (const [bx, by] of [[8, 4], [4, 8], [12, 8], [8, 12]]) {
        ctx.fillStyle = glass[(x * 3 + y + bx) % 4];
        ctx.beginPath(); ctx.arc(px + bx, py + by, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(px + bx - 0.8, py + by - 0.8, 0.7, 0.7);
      }
      break;
    }
    // ---------- Parking abandonné ----------
    case 'a': case 'w': case 'V': case 'K': case 'P': {
      // Asphalte fissuré + lignes de places effacées
      ctx.strokeStyle = 'rgba(20,20,25,.45)'; ctx.lineWidth = 0.5;
      if ((x * 7 + y * 13) % 5 === 0) { ctx.beginPath(); ctx.moveTo(px + 2, py + 5); ctx.lineTo(px + 7, py + 8); ctx.lineTo(px + 6, py + 13); ctx.stroke(); }
      ctx.fillStyle = 'rgba(240,240,230,.35)';
      if (y % 3 !== 0 && x % 2 === 0) ctx.fillRect(px, py + 1, 1, 14);
      if (c === 'w') { // mauvaises herbes dans les fissures (rencontres)
        ctx.fillStyle = '#4f8a3a';
        for (let i = 0; i < 5; i++) {
          const gx = px + 2 + ((x * 5 + i * 7) % 12), gy = py + 4 + ((y * 3 + i * 5) % 9);
          const sway = Math.sin(t / 350 + i + x) * 0.6;
          ctx.beginPath(); ctx.moveTo(gx - 1, gy + 4); ctx.quadraticCurveTo(gx + sway, gy, gx + sway, gy - 3); ctx.lineTo(gx + 1, gy + 4); ctx.fill();
        }
        ctx.fillStyle = '#e8d84a'; ctx.beginPath(); ctx.arc(px + 4 + (x % 3) * 3, py + 5, 0.8, 0, Math.PI * 2); ctx.fill(); // pissenlit
      } else if (c === 'V') { // épave de voiture
        const hue = ['#8a3a2a', '#3a5a8a', '#6a6a3a', '#7a7a7a'][(x + y) % 4];
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(px + 1, py + 13, 14, 2);
        ctx.fillStyle = hue; ctx.beginPath(); ctx.roundRect(px + 1, py + 5, 14, 8, 2); ctx.fill();
        ctx.beginPath(); ctx.roundRect(px + 3.5, py + 2, 9, 5, 2); ctx.fill();
        ctx.fillStyle = 'rgba(160,200,220,.55)'; ctx.fillRect(px + 4.5, py + 3, 3.2, 3); ctx.fillRect(px + 8.3, py + 3, 3.2, 3);
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 0.4; // vitre brisée
        ctx.beginPath(); ctx.moveTo(px + 9, py + 3); ctx.lineTo(px + 10.5, py + 5.5); ctx.moveTo(px + 11, py + 3.2); ctx.lineTo(px + 9.5, py + 5); ctx.stroke();
        ctx.fillStyle = '#8a4a1e'; ctx.fillRect(px + 2, py + 8, 3, 2); ctx.fillRect(px + 10, py + 10, 2.5, 1.5); // rouille
        ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(px + 4, py + 13, 1.8, 0, Math.PI * 2); ctx.arc(px + 12, py + 13, 1.8, 0, Math.PI * 2); ctx.fill();
      } else if (c === 'K') { // caddie renversé
        drawCart(ctx, px, py, true);
      } else if (c === 'P') { // panneau P
        ctx.fillStyle = '#5a5a60'; ctx.fillRect(px + 7, py + 7, 2, 9);
        ctx.fillStyle = '#2a5ad8'; ctx.beginPath(); ctx.roundRect(px + 2.5, py + 0.5, 11, 9, 1.5); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '900 7px Inter, system-ui, sans-serif'; ctx.textBaseline = 'top'; ctx.fillText('P', px + 5.5, py + 1.5);
      }
      break;
    }
    case 'L': { // grillage
      ctx.strokeStyle = '#9aa0a6'; ctx.lineWidth = 0.5;
      for (let i = -16; i < 16; i += 4) {
        ctx.beginPath(); ctx.moveTo(px + i, py + 2); ctx.lineTo(px + i + 14, py + 16); ctx.moveTo(px + i + 14, py + 2); ctx.lineTo(px + i, py + 16); ctx.stroke();
      }
      ctx.fillStyle = '#6a6e72'; ctx.fillRect(px, py + 1.5, TILE, 1.2); ctx.fillRect(px + 7, py + 1, 1.5, 15);
      break;
    }
    // ---------- Urbex ----------
    case 'q': case 'u': case 'x': case 'o': {
      ctx.strokeStyle = 'rgba(40,35,30,.35)'; ctx.lineWidth = 0.5;
      ctx.strokeRect(px + 0.25, py + 0.25, 15.5, 15.5);
      if ((x + y * 3) % 4 === 0) { ctx.beginPath(); ctx.moveTo(px + 3, py + 2); ctx.lineTo(px + 8, py + 9); ctx.lineTo(px + 13, py + 10); ctx.stroke(); }
      if (c === 'u') { // béton éventré, gravats et herbes folles (rencontres)
        ctx.fillStyle = '#6a655f';
        for (let i = 0; i < 6; i++) ctx.fillRect(px + ((x * 3 + i * 5) % 13), py + ((y * 7 + i * 3) % 13), 2, 1.5);
        ctx.fillStyle = '#5a8a3a';
        for (let i = 0; i < 3; i++) {
          const gx = px + 3 + ((x * 7 + i * 5) % 10), gy = py + 9 + (i % 2) * 3;
          ctx.beginPath(); ctx.moveTo(gx - 1, gy + 3); ctx.lineTo(gx + Math.sin(t / 400 + i) * 0.6, gy - 3); ctx.lineTo(gx + 1, gy + 3); ctx.fill();
        }
        ctx.fillStyle = 'rgba(200,230,255,.6)'; ctx.fillRect(px + 10, py + 3, 1.5, 0.8); // éclat de verre
      } else if (c === 'x') { // tas de gravats
        ctx.fillStyle = '#5a554f';
        ctx.beginPath(); ctx.moveTo(px + 1, py + 15); ctx.lineTo(px + 5, py + 6); ctx.lineTo(px + 9, py + 9); ctx.lineTo(px + 12, py + 4); ctx.lineTo(px + 15, py + 15); ctx.fill();
        ctx.fillStyle = '#7a756f'; ctx.fillRect(px + 4, py + 9, 4, 3); ctx.fillRect(px + 9, py + 7, 3, 2);
        ctx.strokeStyle = '#8a4a1e'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(px + 6, py + 5); ctx.lineTo(px + 11, py + 12); ctx.stroke(); // fer à béton
      } else if (c === 'o') { // fût rouillé
        ctx.fillStyle = '#8a4a1e'; ctx.beginPath(); ctx.roundRect(px + 3, py + 2, 10, 13, 2); ctx.fill();
        ctx.fillStyle = '#a85a24'; ctx.fillRect(px + 4, py + 2, 4, 13);
        ctx.fillStyle = '#5a2e12'; ctx.fillRect(px + 3, py + 5, 10, 1); ctx.fillRect(px + 3, py + 11, 10, 1);
        ctx.fillStyle = '#e0c040'; ctx.beginPath(); ctx.moveTo(px + 8, py + 6.5); ctx.lineTo(px + 10, py + 10); ctx.lineTo(px + 6, py + 10); ctx.fill();
      }
      break;
    }
    case 'Y': { // mur en ruine tagué
      for (let rr = 0; rr < 4; rr++) for (let i = -1; i < 3; i++) {
        if ((x * 5 + y * 3 + rr * 7 + i) % 9 === 0) continue; // briques manquantes
        ctx.fillStyle = (x + rr + i) % 3 ? '#9a6a5a' : '#8a5a4a';
        ctx.fillRect(px + (rr % 2 ? 4 : 0) + i * 8 + 0.5, py + rr * 4 + 0.5, 7, 3);
      }
      const tags = ['#e0306a', '#30c0e0', '#e0d030', '#7ae040'];
      if ((x * 3 + y) % 3 === 0) {
        ctx.strokeStyle = tags[(x + y) % 4]; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px + 2, py + 11); ctx.bezierCurveTo(px + 5, py + 3, px + 8, py + 14, px + 14, py + 5); ctx.stroke();
        ctx.lineCap = 'butt';
      }
      break;
    }
    // ---------- Bar abandonné ----------
    case 'M': {
      for (let rr = 0; rr < 4; rr++) for (let i = -1; i < 3; i++) {
        ctx.fillStyle = (x + rr + i) % 3 ? '#4a3030' : '#3e2626';
        ctx.fillRect(px + (rr % 2 ? 4 : 0) + i * 8 + 0.5, py + rr * 4 + 0.5, 7, 3);
      }
      if ((x + y) % 4 === 0) { ctx.fillStyle = 'rgba(40,80,40,.4)'; ctx.fillRect(px + 2, py + 8, 5, 8); } // lierre / moisissure
      break;
    }
    case 'z': case 'T': {
      // Carrelage à damier cassé (rencontres)
      ctx.fillStyle = (x + y) % 2 ? '#6e5240' : '#54402f';
      ctx.fillRect(px, py, TILE, TILE);
      if ((x * 5 + y * 7) % 4 === 0) { ctx.fillStyle = '#3a2a1e'; ctx.beginPath(); ctx.moveTo(px + 3, py + 3); ctx.lineTo(px + 10, py + 5); ctx.lineTo(px + 6, py + 12); ctx.fill(); }
      if (c === 'z' && (x * 3 + y) % 3 === 0) { // verre brisé qui brille
        ctx.fillStyle = 'rgba(190,230,200,.7)';
        ctx.fillRect(px + 9, py + 10, 1.5, 1); ctx.fillRect(px + 11, py + 12, 1, 1.5); ctx.fillRect(px + 4, py + 9, 1, 1);
      }
      if (c === 'T') { // table bistrot renversée et tabouret
        ctx.fillStyle = '#2a1a12'; ctx.fillRect(px + 7, py + 6, 2, 8);
        ctx.fillStyle = '#7a4a22'; ctx.beginPath(); ctx.ellipse(px + 8, py + 5, 6, 2.5, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9a6030'; ctx.beginPath(); ctx.ellipse(px + 8, py + 4.6, 5, 1.8, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c0c0c0'; ctx.fillRect(px + 4, py + 13, 8, 1.5);
      }
      break;
    }
    case 'Q': { // comptoir poussiéreux
      ctx.fillStyle = '#3a2416'; ctx.fillRect(px, py + 4, TILE, 12);
      ctx.fillStyle = '#6a4024'; ctx.fillRect(px, py + 3, TILE, 4);
      ctx.fillStyle = '#c8a050'; ctx.fillRect(px, py + 6.5, TILE, 0.6);
      if (x % 3 === 0) { ctx.fillStyle = 'rgba(220,240,248,.7)'; ctx.fillRect(px + 5, py, 2, 3.5); } // verre oublié
      if (x % 4 === 1) { ctx.fillStyle = '#2e7d32'; ctx.fillRect(px + 10, py - 2, 2.2, 5.5); ctx.fillRect(px + 10.5, py - 4, 1.2, 2); }
      break;
    }
    case 'Z': { // étagère du fond avec bouteilles poussiéreuses
      ctx.fillStyle = '#2a1a12'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(px, py + 7, TILE, 1.5); ctx.fillRect(px, py + 15, TILE, 1);
      const glass = ['#2e7d32', '#8a4a1a', '#c9b45a', '#5a0f22', '#e6eef3'];
      for (let i = 0; i < 3; i++) {
        if ((x * 3 + i) % 5 === 0) continue; // trous dans l'étagère
        ctx.fillStyle = glass[(x + i * 2) % 5];
        ctx.fillRect(px + 1.5 + i * 5, py + 2.5, 3, 4.5); ctx.fillRect(px + 2.3 + i * 5, py + 0.8, 1.4, 2);
        ctx.fillRect(px + 1.5 + i * 5, py + 10, 3, 5); ctx.fillRect(px + 2.3 + i * 5, py + 8.5, 1.4, 2);
      }
      ctx.fillStyle = 'rgba(200,190,170,.18)'; ctx.fillRect(px, py, TILE, TILE); // poussière
      break;
    }
    case 'e': { // feu de camp
      ctx.fillStyle = '#6a6a6a';
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ctx.beginPath(); ctx.arc(px + 8 + Math.cos(a) * 5.5, py + 11 + Math.sin(a) * 2.5, 1.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#6a3a1a'; ctx.fillRect(px + 4, py + 10, 8, 1.6); ctx.fillRect(px + 6, py + 9, 1.6, 4);
      const f = Math.sin(t / 80) * 0.8;
      ctx.fillStyle = '#ff8a20'; ctx.beginPath(); ctx.moveTo(px + 4.5, py + 11); ctx.quadraticCurveTo(px + 8 + f, py - 1, px + 11.5, py + 11); ctx.fill();
      ctx.fillStyle = '#ffd25a'; ctx.beginPath(); ctx.moveTo(px + 6, py + 11); ctx.quadraticCurveTo(px + 8 - f, py + 3, px + 10, py + 11); ctx.fill();
      const g = ctx.createRadialGradient(px + 8, py + 8, 0, px + 8, py + 8, 22);
      g.addColorStop(0, 'rgba(255,170,60,.3)'); g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g; ctx.fillRect(px - 14, py - 14, 44, 44);
      break;
    }
    // ---------- Ruelle de nuit ----------
    case 'p': case 'i': case 'g': case 'U': case 'A': {
      // Pavés luisants
      for (let rr = 0; rr < 4; rr++) for (let i = 0; i < 4; i++) {
        ctx.fillStyle = (x * 3 + y * 5 + rr + i) % 4 ? '#454150' : '#3e3a48';
        ctx.beginPath(); ctx.roundRect(px + i * 4 + (rr % 2 ? 2 : 0) - 1.5, py + rr * 4 + 0.5, 3.4, 3.2, 0.8); ctx.fill();
      }
      if (c === 'g') { // flaque qui reflète les néons
        ctx.fillStyle = 'rgba(80,120,200,.35)'; ctx.beginPath(); ctx.ellipse(px + 8, py + 9, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255,90,170,${0.25 + Math.sin(t / 400 + x) * 0.1})`; ctx.fillRect(px + 5, py + 8, 6, 0.8);
      } else if (c === 'i') { // terrasse : chaises et tables de bistrot (rencontres)
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = '#2a2a30'; ctx.fillRect(px + 7.3, py + 6, 1.4, 7);
          ctx.fillStyle = '#c0c4ca'; ctx.beginPath(); ctx.ellipse(px + 8, py + 6, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(230,240,248,.8)'; ctx.fillRect(px + 6, py + 2.5, 1.5, 3);
        } else {
          ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(px + 4, py + 4); ctx.lineTo(px + 4, py + 13); ctx.moveTo(px + 4, py + 9); ctx.lineTo(px + 11, py + 9); ctx.lineTo(px + 11, py + 13); ctx.stroke();
        }
      } else if (c === 'U') { // lampadaire
        ctx.fillStyle = '#20202a'; ctx.fillRect(px + 7, py + 3, 2, 13); ctx.fillRect(px + 5, py + 15, 6, 1);
        ctx.fillStyle = '#20202a'; ctx.fillRect(px + 4, py + 1, 8, 2.5);
        ctx.fillStyle = '#fff2b0'; ctx.fillRect(px + 5, py + 3.3, 6, 1.2);
      } else if (c === 'A') { // poubelle
        ctx.fillStyle = '#2f5a3a'; ctx.beginPath(); ctx.roundRect(px + 2.5, py + 4, 11, 11, 1.5); ctx.fill();
        ctx.fillStyle = '#3a6e46'; ctx.fillRect(px + 2, py + 3, 12, 2.5);
        ctx.fillStyle = '#2e7d32'; ctx.fillRect(px + 5, py + 0.5, 2, 3.5); ctx.fillStyle = '#8a4a1a'; ctx.fillRect(px + 9, py + 1, 2, 3); // bouteilles qui dépassent
      }
      break;
    }
    case 'X': { // façade d'immeuble avec fenêtres allumées
      for (let rr = 0; rr < 4; rr++) for (let i = -1; i < 3; i++) {
        ctx.fillStyle = (x + rr + i) % 3 ? '#5a3434' : '#4e2c2c';
        ctx.fillRect(px + (rr % 2 ? 4 : 0) + i * 8 + 0.5, py + rr * 4 + 0.5, 7, 3);
      }
      if ((x * 7 + y * 3) % 3 === 0) {
        const lit = (x * 5 + y * 11 + Math.floor(t / 4000)) % 4 !== 0;
        ctx.fillStyle = lit ? '#ffd27a' : '#1a1a24';
        ctx.fillRect(px + 4, py + 3, 8, 9);
        ctx.fillStyle = '#2a1a1a'; ctx.fillRect(px + 7.6, py + 3, 0.8, 9); ctx.fillRect(px + 4, py + 7, 8, 0.8);
        if (lit) { ctx.fillStyle = 'rgba(255,210,122,.15)'; ctx.fillRect(px + 2, py + 12, 12, 4); }
      }
      break;
    }
    case 'Æ': case 'ø': case '¦': { // Distillerie : sol de dalles, puis alambic, vanne ou rail de grille
      ctx.strokeStyle = 'rgba(30,20,15,.35)'; ctx.lineWidth = 0.5;
      ctx.strokeRect(px + 0.25, py + 0.25, 7.75, 7.75); ctx.strokeRect(px + 8, py + 8, 7.75, 7.75);
      ctx.strokeRect(px + 8, py + 0.25, 7.75, 7.75); ctx.strokeRect(px + 0.25, py + 8, 7.75, 7.75);
      if (c === 'Æ') { // alambic de cuivre : cuve bombée, chapiteau, col de cygne
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(px + 8, py + 15, 7, 1.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3a2a22'; ctx.fillRect(px + 2.5, py + 12, 11, 3);
        const cg = ctx.createLinearGradient(px + 1, 0, px + 15, 0);
        cg.addColorStop(0, '#7a3a1a'); cg.addColorStop(0.35, '#e8915a'); cg.addColorStop(0.55, '#ffc890'); cg.addColorStop(1, '#8a4420');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.ellipse(px + 8, py + 9, 6.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(px + 8, py + 3.6, 3.2, 2.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(px + 6.8, py + 4, 2.4, 2.5);
        ctx.strokeStyle = '#b8642e'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px + 9.5, py + 2); ctx.quadraticCurveTo(px + 14, py + 0.5, px + 15.5, py + 4); ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.fillStyle = 'rgba(255,240,210,.55)'; ctx.fillRect(px + 4.5, py + 7, 1, 3.5);
        ctx.strokeStyle = 'rgba(80,30,10,.6)'; ctx.lineWidth = 0.4;
        ctx.beginPath(); ctx.moveTo(px + 1.8, py + 9); ctx.lineTo(px + 14.2, py + 9); ctx.stroke();
        // Vapeur qui s'échappe
        const s = ((t / 1400) + x * 0.3) % 1;
        ctx.fillStyle = `rgba(235,235,240,${0.35 * (1 - s)})`;
        ctx.beginPath(); ctx.arc(px + 15.5 + s * 2, py + 3 - s * 6, 1 + s * 2, 0, Math.PI * 2); ctx.fill();
      } else if (c === 'ø') { // vanne de vapeur sur son tuyau (la roue est dessinée par la scène selon son état)
        ctx.fillStyle = '#5a5a62'; ctx.fillRect(px, py + 6.5, 16, 3); ctx.fillRect(px + 6.5, py, 3, 16);
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(px, py + 6.5, 16, 0.8);
        ctx.fillStyle = '#3e3e46'; ctx.beginPath(); ctx.arc(px + 8, py + 8, 3.2, 0, Math.PI * 2); ctx.fill();
      } else { // rails au sol d'une grille de cuverie
        ctx.fillStyle = '#2e2a2c'; ctx.fillRect(px, py + 7, 16, 2);
        ctx.fillStyle = 'rgba(200,190,170,.25)'; ctx.fillRect(px, py + 7, 16, 0.6);
      }
      break;
    }
    case '^': { // trappe de cave en bois, anneau de fer
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.roundRect(px + 1.5, py + 2.5, 13.5, 13, 2); ctx.fill();
      ctx.fillStyle = '#6a4426'; ctx.beginPath(); ctx.roundRect(px + 1.5, py + 1.5, 13, 12.5, 2); ctx.fill();
      ctx.strokeStyle = '#4a2c16'; ctx.lineWidth = 0.6;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + 1.5 + i * 3.25, py + 2); ctx.lineTo(px + 1.5 + i * 3.25, py + 13.5); ctx.stroke(); }
      ctx.fillStyle = '#3a3a40'; ctx.fillRect(px + 1.5, py + 4, 13, 1.4); ctx.fillRect(px + 1.5, py + 10.5, 13, 1.4);
      ctx.strokeStyle = '#8a8a92'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(px + 8, py + 8, 1.8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(px + 2, py + 2, 12, 0.8);
      break;
    }
    case 'I': { // porte en bois dans un mur
      ctx.fillStyle = '#2a1a12'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#6a4024'; ctx.fillRect(px + 1, py + 1, 14, 15);
      ctx.strokeStyle = '#4a2a16'; ctx.lineWidth = 0.6; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + 1 + i * 3.5, py + 1); ctx.lineTo(px + 1 + i * 3.5, py + 16); ctx.stroke(); }
      ctx.fillStyle = '#d4af37'; ctx.beginPath(); ctx.arc(px + (x % 2 ? 3 : 13), py + 9, 0.9, 0, Math.PI * 2); ctx.fill();
      break;
    }
    // ---------- Bar de Dédé ----------
    case 'm': case 'J': case '@': case '$': case '&': {
      // Parquet collant
      ctx.fillStyle = (y % 2) ? '#6a4630' : '#5e3e2a'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(px + ((y * 5) % 16), py, 0.6, TILE); ctx.fillRect(px, py + 15.4, TILE, 0.6);
      if ((x * 3 + y * 7) % 11 === 0) { ctx.fillStyle = 'rgba(200,140,40,.25)'; ctx.beginPath(); ctx.ellipse(px + 6, py + 9, 3.5, 2, 0, 0, Math.PI * 2); ctx.fill(); } // tache collante
      if (c === '&') { // table haute + verres
        ctx.fillStyle = '#1e1a1e'; ctx.fillRect(px + 7.2, py + 6, 1.6, 9); ctx.fillRect(px + 4, py + 14.5, 8, 1.2);
        ctx.fillStyle = '#2a2430'; ctx.beginPath(); ctx.arc(px + 8, py + 6, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(230,240,248,.85)'; ctx.fillRect(px + 5, py + 2.5, 2, 3.5); ctx.fillRect(px + 9.5, py + 3, 2.2, 3);
        ctx.fillStyle = '#f08a30'; ctx.fillRect(px + 9.5, py + 4.2, 2.2, 1.8);
      } else if (c === 'J') { // platines DJ
        ctx.fillStyle = '#1a1a20'; ctx.beginPath(); ctx.roundRect(px, py + 3, 16, 12, 1.5); ctx.fill();
        ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(px + 8, py + 8, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(px + 8, py + 8); ctx.rotate(t / 300);
        ctx.fillStyle = '#c0306a'; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#999'; ctx.fillRect(2, -0.3, 2, 0.6); ctx.restore();
        ctx.fillStyle = ['#3aff7a', '#ff3a8a', '#3ad0ff'][Math.floor(t / 200 + x) % 3]; ctx.fillRect(px + 1.5, py + 12.5, 2, 1);
      } else if (c === '@') { // juke-box
        ctx.fillStyle = '#8a1f3a'; ctx.beginPath(); ctx.roundRect(px + 2, py + 1, 12, 15, [6, 6, 1, 1]); ctx.fill();
        ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.roundRect(px + 4, py + 3, 8, 6, [4, 4, 0, 0]); ctx.fill();
        for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#ff3a8a', '#3ad0ff', '#3aff7a'][(i + Math.floor(t / 250)) % 3]; ctx.fillRect(px + 4 + i * 3, py + 11, 2, 3); }
      } else if (c === '$') { // flipper
        ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.roundRect(px + 1, py + 2, 14, 13, 1.5); ctx.fill();
        ctx.fillStyle = '#3ad0ff'; ctx.fillRect(px + 2.5, py + 3.5, 11, 8);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px + 5 + Math.sin(t / 300) * 3, py + 7 + Math.cos(t / 260) * 2, 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd27a'; ctx.fillRect(px + 2, py + 12.5, 12, 1.5);
      }
      break;
    }
    case '0': { // piste de danse lumineuse
      const hue = ((x * 47 + y * 83 + Math.floor(t / 400) * 60) % 360);
      ctx.fillStyle = `hsl(${hue}, 45%, ${(x + y + Math.floor(t / 400)) % 2 ? 40 : 20}%)`;
      ctx.fillRect(px + 0.5, py + 0.5, 15, 15);
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(px + 1.5, py + 1.5, 6, 1);
      break;
    }
    // ---------- Vignoble, golf, rues ----------
    case 'v': { // rang de vigne : piquets, fil, ceps feuillus et grappes
      ctx.fillStyle = 'rgba(40,30,20,.25)'; ctx.fillRect(px, py + 11, TILE, 3);
      ctx.strokeStyle = '#8a8a80'; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(px, py + 6); ctx.lineTo(px + TILE, py + 6); ctx.stroke();
      if (x % 3 === 0) { ctx.fillStyle = '#6a4a2a'; ctx.fillRect(px + 1, py + 3, 1.2, 10); }
      for (let i = 0; i < 3; i++) {
        const lx = px + 3 + i * 5, sway = Math.sin(t / 900 + x + i) * 0.4;
        ctx.fillStyle = '#5a3a1e'; ctx.fillRect(lx - 0.5, py + 8, 1, 5);
        ctx.fillStyle = i % 2 ? '#3f7a34' : '#4f8a3a';
        ctx.beginPath(); ctx.arc(lx + sway, py + 5, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5f9a44'; ctx.beginPath(); ctx.arc(lx - 1 + sway, py + 4, 1.8, 0, Math.PI * 2); ctx.fill();
        if ((x + i) % 2 === 0) { // grappe
          ctx.fillStyle = (x + y) % 3 ? '#4a1a3a' : '#b8c45a';
          for (const [gx, gy] of [[0, 0], [-0.8, 1], [0.8, 1], [0, 2]]) { ctx.beginPath(); ctx.arc(lx + 1 + gx, py + 8 + gy, 0.75, 0, Math.PI * 2); ctx.fill(); }
        }
      }
      break;
    }
    case '"': { // tournesols (rencontres)
      for (let i = 0; i < 3; i++) {
        const fx = px + 3 + i * 5 + ((y * 3) % 2), fy = py + 2 + (i % 2) * 3;
        const sway = Math.sin(t / 700 + x * 0.7 + i) * 0.5;
        ctx.strokeStyle = '#4a7a2a'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(fx, py + 15); ctx.lineTo(fx + sway, fy + 2); ctx.stroke();
        ctx.fillStyle = '#4f8a32'; ctx.beginPath(); ctx.ellipse(fx - 1.5, py + 11, 1.8, 0.8, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f0c020';
        for (let p2 = 0; p2 < 8; p2++) { const a = p2 * Math.PI / 4; ctx.beginPath(); ctx.ellipse(fx + sway + Math.cos(a) * 1.7, fy + Math.sin(a) * 1.7, 1, 0.5, a, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#5a3a14'; ctx.beginPath(); ctx.arc(fx + sway, fy, 1.1, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case '_': // fairway : bandes de tonte
      ctx.fillStyle = (x + Math.floor(y / 2)) % 2 ? 'rgba(170,220,120,.55)' : 'rgba(140,200,100,.5)';
      ctx.fillRect(px, py, TILE + 0.05, TILE + 0.05);
      break;
    case ':': { // bunker de sable
      ctx.fillStyle = '#e6d6a8'; ctx.beginPath(); ctx.ellipse(px + 8, py + 8, 9, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(180,150,90,.35)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(px + 3 + i * 3.5, py + 8 + Math.sin(i) * 3, 0.5, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case '!': { // trou et drapeau
      ctx.fillStyle = 'rgba(170,220,120,.6)'; ctx.beginPath(); ctx.ellipse(px + 8, py + 12, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.ellipse(px + 8, py + 12.5, 1.6, 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8e4dc'; ctx.fillRect(px + 7.6, py - 6, 0.8, 18.5);
      const f = Math.sin(t / 300 + x) * 0.8;
      ctx.fillStyle = '#c0281e'; ctx.beginPath(); ctx.moveTo(px + 8.4, py - 6); ctx.quadraticCurveTo(px + 12, py - 4.5 + f, px + 14, py - 4 + f * 0.5); ctx.lineTo(px + 8.4, py - 1.5); ctx.fill();
      break;
    }
    case '|': { // pont de planches
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px, py + 14, TILE, 2);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#9a6a3a' : '#8a5a2e';
        ctx.fillRect(px, py + i * 4, TILE + 0.05, 3.6);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px + 2 + (i * 5) % 9, py + i * 4 + 1.6, 0.6, 0.6);
      }
      ctx.fillStyle = '#5a3a1e'; ctx.fillRect(px, py, 1.4, TILE); ctx.fillRect(px + TILE - 1.4, py, 1.4, TILE); // garde-corps
      break;
    }
    case '+': { // chaussée : asphalte, ligne médiane pointillée, passage piéton au carrefour
      ctx.fillStyle = (x * 7 + y * 3) % 5 ? '#4a4a50' : '#46464c'; ctx.fillRect(px, py, TILE + 0.05, TILE + 0.05);
      const horiz = map.rows[y]?.[x - 1] === '+' && map.rows[y]?.[x + 1] === '+';
      const vert = map.rows[y - 1]?.[x] === '+' && map.rows[y + 1]?.[x] === '+';
      ctx.fillStyle = 'rgba(240,230,190,.7)';
      if (horiz && !vert && map.rows[y + 1]?.[x] === '+' && x % 3 === 0) ctx.fillRect(px + 2, py + 15, 9, 1);
      if (vert && !horiz && map.rows[y]?.[x + 1] === '+' && y % 3 === 0) ctx.fillRect(px + 15, py + 2, 1, 9);
      if (horiz && vert) { ctx.fillStyle = 'rgba(240,240,235,.55)'; for (let i = 0; i < 4; i++) ctx.fillRect(px + i * 4, py + 1, 2.4, 14); }
      break;
    }
    case '-': { // trottoir en dalles claires
      ctx.fillStyle = (x + y) % 2 ? '#bdb5a8' : '#b4ac9e'; ctx.fillRect(px, py, TILE + 0.05, TILE + 0.05);
      ctx.strokeStyle = 'rgba(80,70,60,.18)'; ctx.lineWidth = 0.4; ctx.strokeRect(px + 0.2, py + 0.2, 7.8, 7.8); ctx.strokeRect(px + 8, py + 8, 7.8, 7.8);
      const nearRoad = ['+'].includes(map.rows[y]?.[x + 1]) || ['+'].includes(map.rows[y]?.[x - 1]) || ['+'].includes(map.rows[y + 1]?.[x]) || ['+'].includes(map.rows[y - 1]?.[x]);
      if (nearRoad) { ctx.fillStyle = '#d8d2c6'; if (map.rows[y + 1]?.[x] === '+') ctx.fillRect(px, py + 14.5, TILE, 1.5); if (map.rows[y - 1]?.[x] === '+') ctx.fillRect(px, py, TILE, 1.5); if (map.rows[y]?.[x + 1] === '+') ctx.fillRect(px + 14.5, py, 1.5, TILE); if (map.rows[y]?.[x - 1] === '+') ctx.fillRect(px, py, 1.5, TILE); }
      break;
    }
    case '%': { // étal de marché avec auvent rayé
      ctx.fillStyle = '#6a4a2a'; ctx.fillRect(px + 1, py + 8, 14, 7);
      ctx.fillStyle = '#8a6a3a'; ctx.fillRect(px + 1, py + 7, 14, 2);
      const goods = ['#e07a10', '#c0281e', '#4f8a32', '#f0c020', '#8a3a6a'];
      for (let i = 0; i < 5; i++) { ctx.fillStyle = goods[(x + i) % 5]; ctx.beginPath(); ctx.arc(px + 2.5 + i * 2.8, py + 6.5, 1.3, 0, Math.PI * 2); ctx.fill(); }
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#f2ece0' : (x % 2 ? '#c0281e' : '#2a5a8a'); ctx.fillRect(px + i * 4, py, 4, 4); }
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(px, py + 4, TILE, 1);
      break;
    }
    // ---------- Supermarché ----------
    case 'H': {
      ctx.fillStyle = '#dcd6ca'; ctx.fillRect(px, py + 12, TILE, 4);
      ctx.fillStyle = '#d63a3a'; ctx.fillRect(px, py + 11, TILE, 1.4); // frise rouge
      ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(px, py, 0.5, 11);
      break;
    }
    case 'n': case 'y': case 'j': case 'E': {
      // Carrelage clair
      ctx.fillStyle = (x + y) % 2 ? '#f4f1ea' : '#e9e4da';
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(0,0,0,.06)'; ctx.lineWidth = 0.4; ctx.strokeRect(px, py, TILE, TILE);
      if (c === 'y') { // allée de rayon : flèches au sol et produits tombés (rencontres)
        ctx.fillStyle = 'rgba(240,200,60,.22)'; ctx.fillRect(px, py, TILE, TILE);
        if ((x * 3 + y * 5) % 7 === 0) { ctx.fillStyle = '#d9a520'; ctx.fillRect(px + 4, py + 9, 3, 4.5); ctx.fillStyle = '#f6f1e2'; ctx.fillRect(px + 4, py + 10.5, 3, 1.5); }
        if ((x * 5 + y) % 9 === 0) { ctx.fillStyle = '#d63a3a'; ctx.beginPath(); ctx.roundRect(px + 9, py + 3, 5, 3, 0.8); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(px + 9.8, py + 4, 3, 0.6); }
      }
      if (c === 'j') drawCart(ctx, px, py, false);
      if (c === 'E') { // portes automatiques vitrées
        ctx.fillStyle = 'rgba(140,200,230,.55)'; ctx.fillRect(px + 1, py, 14, TILE);
        ctx.strokeStyle = '#8a9aa6'; ctx.lineWidth = 0.8; ctx.strokeRect(px + 1, py, 14, TILE);
        ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(px + 3, py + 2, 1, 10);
      }
      break;
    }
    case 'S': { // rayon de produits
      ctx.fillStyle = '#b8bcc2'; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#8a8e94'; ctx.fillRect(px, py + 7, TILE, 1.2); ctx.fillRect(px, py + 14.5, TILE, 1.5);
      const pal = [['#d9a520', '#2e7d32', '#c8202a'], ['#8a1f3a', '#2a3a1e', '#e9e3a0'], ['#4a90c2', '#e6eef3', '#5a3a1a'], ['#f08a30', '#c0306a', '#7cc45a']][(y >> 1) % 4];
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = pal[(x + i) % 3];
        ctx.fillRect(px + 0.8 + i * 3.8, py + 2.5, 2.6, 4.5); ctx.fillRect(px + 1.4 + i * 3.8, py + 1, 1.2, 1.8);
        ctx.fillStyle = pal[(x + i + 1) % 3];
        ctx.fillRect(px + 0.8 + i * 3.8, py + 10, 2.6, 4.5);
      }
      ctx.fillStyle = '#fff'; ctx.fillRect(px + 2, py + 7.2, 3, 1); // étiquette prix
      break;
    }
    case 'G': { // congélateur
      ctx.fillStyle = '#fafafa'; ctx.beginPath(); ctx.roundRect(px + 0.5, py + 1, 15, 15, 1.5); ctx.fill();
      ctx.fillStyle = 'rgba(120,190,240,.65)'; ctx.fillRect(px + 2, py + 3, 12, 9);
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(px + 3, py + 4, 1, 7); ctx.fillRect(px + 6 + (x % 3), py + 5, 4, 2);
      ctx.fillStyle = '#3a7ad8'; ctx.fillRect(px + 0.5, py + 13, 15, 1);
      break;
    }
    case 'O': { // bac promo
      ctx.fillStyle = '#d63a3a'; ctx.beginPath(); ctx.roundRect(px + 1, py + 4, 14, 12, 2); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#d9a520', '#2e7d32', '#e6eef3', '#8a1f3a'][(x + i) % 4]; ctx.fillRect(px + 2 + i * 3.2, py + 1 + (i % 2), 2.6, 5); }
      ctx.fillStyle = '#fff'; ctx.font = '900 4px Inter, system-ui, sans-serif'; ctx.textBaseline = 'top'; ctx.fillText('PROMO', px + 2, py + 9.5);
      break;
    }
    default:
  }
}

/** Arche d'entrée de zone, bien visible, avec banderole. */
function drawArch(ctx, a, camX, camY) {
  const x = a.x * TILE - camX, y = a.y * TILE - camY, w = a.w * TILE;
  ctx.fillStyle = '#6a4220';
  ctx.fillRect(x - 5, y - 10, 4, 26);
  ctx.fillRect(x + w + 1, y - 10, 4, 26);
  ctx.fillStyle = '#8a5a2a';
  ctx.beginPath(); ctx.roundRect(x - 8, y - 14, w + 16, 9, 2); ctx.fill();
  ctx.fillStyle = '#f3e3c8';
  ctx.font = '700 5.5px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(a.label, x + w / 2, y - 9.5);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  // Guirlande de petites lumières
  for (let i = 0; i <= 6; i++) {
    const lx = x - 4 + ((w + 8) * i) / 6;
    ctx.fillStyle = ['#ffd27a', '#f06a8a', '#7ad8f0'][i % 3];
    ctx.beginPath(); ctx.arc(lx, y - 3 + Math.sin((i / 6) * Math.PI) * 3, 1, 0, Math.PI * 2); ctx.fill();
  }
}

/** Enseigne au-dessus d'une façade. */
function drawFacade(ctx, f, camX, camY) {
  const x = f.x * TILE - camX, y = f.y * TILE - camY;
  const cx = x + (f.w * TILE) / 2;
  ctx.fillStyle = '#2a1a14';
  ctx.beginPath(); ctx.roundRect(cx - 34, y + 6, 68, 12, 2); ctx.fill();
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.fillStyle = '#f3d27a';
  ctx.font = '800 7px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(f.label, cx, y + 12.5);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  // Porte voûtée
  const dx = cx - 16, dy = y + 2 * TILE - 4;
  ctx.fillStyle = '#3a2416';
  ctx.beginPath(); ctx.moveTo(dx, dy + 20); ctx.lineTo(dx, dy + 6); ctx.arc(dx + 16, dy + 6, 16, Math.PI, 0); ctx.lineTo(dx + 32, dy + 20); ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); ctx.moveTo(dx + 3, dy + 20); ctx.lineTo(dx + 3, dy + 7); ctx.arc(dx + 16, dy + 7, 13, Math.PI, 0); ctx.lineTo(dx + 29, dy + 20); ctx.fill();
  ctx.strokeStyle = '#3a2416'; ctx.lineWidth = 0.8;
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(dx + 3 + i * 6.5, dy - 4); ctx.lineTo(dx + 3 + i * 6.5, dy + 20); ctx.stroke(); }
}

/** Obscurité de cave : halo autour du joueur et des bougies. */
export function drawDarkness(ctx, map, camX, camY, playerX, playerY, w, h, t) {
  const flick = Math.sin(t / 110) * 2;
  const g = ctx.createRadialGradient(playerX, playerY, 18, playerX, playerY, 120 + flick);
  g.addColorStop(0, 'rgba(15,8,12,0)');
  g.addColorStop(1, 'rgba(15,8,12,.72)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  map.rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== 'k') return;
    const px = x * TILE - camX + 8, py = y * TILE - camY + 7;
    const cg = ctx.createRadialGradient(px, py, 0, px, py, 46 + flick);
    cg.addColorStop(0, 'rgba(255,170,70,.32)');
    cg.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(px - 50, py - 50, 100, 100);
  }));
  ctx.restore();
}

/** Caddie (debout, ou renversé sur le parking). */
function drawCart(ctx, px, py, tipped) {
  ctx.save();
  ctx.translate(px + 8, py + 8);
  if (tipped) ctx.rotate(-0.5);
  ctx.strokeStyle = '#b8c0c8'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(5, -4); ctx.lineTo(4, 3); ctx.lineTo(-5, 3); ctx.closePath(); ctx.stroke();
  for (let i = -4; i < 5; i += 2) { ctx.beginPath(); ctx.moveTo(i, -4); ctx.lineTo(i - 0.4, 3); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-7.5, -6); ctx.stroke();
  ctx.fillStyle = '#d63a3a'; ctx.fillRect(-8.5, -7, 2.5, 1.2); // poignée
  ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(-4, 5, 1, 0, Math.PI * 2); ctx.arc(3, 5, 1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Panneaux suspendus (supermarché) et pancartes de zone. */
export function drawLabels(ctx, map, camX, camY) {
  for (const l of map.labels ?? []) {
    const cx = l.x * TILE - camX + 8, y = l.y * TILE - camY - 5;
    ctx.font = '800 5px Inter, system-ui, sans-serif';
    const w = ctx.measureText(l.text).width + 8;
    ctx.strokeStyle = 'rgba(80,80,80,.6)'; ctx.lineWidth = 0.4;
    ctx.beginPath(); ctx.moveTo(cx - w / 2 + 2, y - 3); ctx.lineTo(cx - w / 2 + 2, y); ctx.moveTo(cx + w / 2 - 2, y - 3); ctx.lineTo(cx + w / 2 - 2, y); ctx.stroke();
    ctx.fillStyle = l.color;
    ctx.beginPath(); ctx.roundRect(cx - w / 2, y, w, 8, 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(l.text, cx, y + 4.3);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }
  for (const n of map.neons ?? []) {
    // Enseigne néon qui grésille
    const cx = n.x * TILE - camX, y = n.y * TILE - camY + 3;
    const flicker = Math.random() < 0.06 ? 0.25 : 1;
    ctx.save();
    ctx.font = '900 7px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const rgb = hexToRgb(n.color ?? '#ff3a8a');
    ctx.shadowColor = n.color ?? '#ff3a8a'; ctx.shadowBlur = 6 * flicker;
    ctx.fillStyle = `rgba(${rgb},${flicker})`;
    ctx.fillText(n.text, cx, y + 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgba(255,230,240,${0.9 * flicker})`;
    ctx.fillText(n.text, cx, y + 4);
    ctx.restore();
  }
}

/** Nuit en ville : voile bleu-violet percé par les lampadaires, les néons et un halo autour du joueur. */
export function drawNight(ctx, map, camX, camY, playerX, playerY, w, h, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(16,10,40,.5)';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, rgb, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glow(playerX, playerY, 40, '120,110,160', 0.25);
  map.rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === 'U') glow(x * TILE - camX + 8, y * TILE - camY + 4, 42, '255,210,120', 0.32);
  }));
  for (const n of map.neons ?? []) {
    const rgb = hexToRgb(n.color ?? '#ff3a8a');
    glow(n.x * TILE - camX, n.y * TILE - camY + 10, 40, rgb, 0.25);
  }
  ctx.restore();
}

/** Ambiance boîte de nuit : pénombre et projecteurs colorés qui balayent la salle. */
export function drawDisco(ctx, map, camX, camY, w, h, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,8,30,.35)';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  const colors = ['255,60,140', '60,200,255', '120,255,120'];
  colors.forEach((rgb, i) => {
    const a = t / 1400 + (i * Math.PI * 2) / 3;
    const x = (12 + Math.cos(a) * 6) * TILE - camX, y = (10 + Math.sin(a * 1.3) * 3) * TILE - camY;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 46);
    g.addColorStop(0, `rgba(${rgb},.32)`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - 46, y - 46, 92, 92);
  });
  ctx.restore();
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `${n >> 16},${(n >> 8) & 255},${n & 255}`;
}
