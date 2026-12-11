// Personnages vectoriels « réalistes » (joueur et PNJ) : 4 directions, marche, respiration.
// Chaque style décrit une personne : morphologie, âge, coiffure, vêtements, accessoires.
// Le personnage tient dans une tuile de 16 px de large et dépasse d'environ 6 px au-dessus.
//
// Champs d'un style :
//   build  : 'slim' | 'average' | 'stocky' | 'heavy' | 'big'      height : facteur (≈ 0.92 à 1.08)
//   age    : 'young' | 'adult' | 'old'                             female : traits plus fins, lèvres
//   skin, hair, hairStyle ('short' | 'buzz' | 'bald' | 'slick' | 'wild' | 'curly' | 'ponytail' | 'bun' | 'long')
//   hat ('cap' | 'beanie'), hatColor
//   top, topType ('tshirt' | 'shirt' | 'polo' | 'jacket' | 'hoodie' | 'tracksuit' | 'tank' | 'sweater' | 'blouse')
//   inner (couleur sous une veste ouverte), coat (blouse longue), vest (gilet), apron + apronType ('bib' | 'waist')
//   bottom, bottomType ('pants' | 'jeans' | 'skirt'), shoes, shoeType ('sneaker' | 'leather' | 'boot')
//   beard ('full' | 'stubble' | 'goatee'), mustache, glasses, shades, earrings, headphones, badge, backpack,
//   towel, bowtie, tie, holds ('flask' | 'shaker' | 'tastevin' | 'glass' | 'tray'), scruffy, eyes (couleur d'iris)

export const STYLES = {
  player: {
    build: 'slim', height: 1, age: 'young', skin: '#e8b994', hair: '#4a3020', hairStyle: 'short', hat: 'cap', hatColor: '#8e2b28',
    top: '#3a5878', topType: 'jacket', inner: '#e6e1d6', bottom: '#33405a', bottomType: 'jeans', shoes: '#e9e6df', shoeType: 'sneaker',
    backpack: '#a87a34', eyes: '#4a3a2a',
  },
  professeur_alambic: {
    build: 'average', height: 0.97, age: 'old', skin: '#e9c2a4', hair: '#e8e6e2', hairStyle: 'wild', beard: 'full', glasses: true,
    top: '#6a5a86', topType: 'shirt', tie: '#7a2a30', coat: '#f1efe8', bottom: '#4a4a55', shoes: '#4a3424', shoeType: 'leather', holds: 'flask', eyes: '#3a5a7a',
  },
  patronne: {
    build: 'heavy', height: 0.95, age: 'adult', female: true, skin: '#e0ae88', hair: '#7a2e1c', hairStyle: 'bun', earrings: true,
    top: '#8e3a52', topType: 'blouse', apron: '#efe6d4', apronType: 'bib', bottom: '#4a2a34', bottomType: 'skirt', shoes: '#3a2a2a', shoeType: 'leather', holds: 'glass',
  },
  chantal: {
    build: 'average', height: 0.98, age: 'adult', female: true, skin: '#eec3a0', hair: '#d6b25a', hairStyle: 'ponytail', earrings: true,
    top: '#a8302c', topType: 'polo', badge: true, bottom: '#2c3348', shoes: '#2a2a2e', shoeType: 'sneaker', eyes: '#3a6a5a',
  },
  sommelier: {
    build: 'slim', height: 1.07, age: 'adult', skin: '#e6b898', hair: '#1e1612', hairStyle: 'slick', mustache: true,
    top: '#f2efe8', topType: 'shirt', vest: '#1c181c', bowtie: '#6e1a26', apron: '#1c181c', apronType: 'waist', bottom: '#1c181c', shoes: '#141012', shoeType: 'leather', holds: 'tastevin',
  },
  caviste: {
    build: 'stocky', height: 0.96, age: 'old', skin: '#cf9a76', hair: '#8a8884', hairStyle: 'short', beard: 'full',
    top: '#6e3a2c', topType: 'sweater', apron: '#5a3a22', apronType: 'bib', bottom: '#3a2e26', shoes: '#2a1a10', shoeType: 'boot', holds: 'glass',
  },
  ko_a: { build: 'average', age: 'adult', scruffy: true, beard: 'stubble', skin: '#e6b48e', hair: '#3a2a1a', hairStyle: 'short', hat: 'cap', hatColor: '#3a5a8a', top: '#b8862e', topType: 'tshirt', bottom: '#4a4a5a', bottomType: 'jeans', shoes: '#d8d4cc', shoeType: 'sneaker' },
  ko_b: { build: 'slim', age: 'young', female: true, scruffy: true, skin: '#cf9a76', hair: '#181412', hairStyle: 'ponytail', top: '#6e4a8a', topType: 'hoodie', bottom: '#2b2f45', bottomType: 'jeans', shoes: '#e8e4dc', shoeType: 'sneaker' },
  ko_c: { build: 'heavy', age: 'adult', scruffy: true, beard: 'stubble', skin: '#eec0a0', hair: '#b0602a', hairStyle: 'curly', top: '#3e7a52', topType: 'tshirt', bottom: '#5a4a3a', shoes: '#3a2a1a', shoeType: 'boot' },
  ko_d: { build: 'average', age: 'adult', female: true, scruffy: true, skin: '#9a6a46', hair: '#221610', hairStyle: 'bun', top: '#b04a58', topType: 'sweater', bottom: '#33334a', bottomType: 'skirt', shoes: '#2a2a2a', shoeType: 'leather' },
  ko_e: { build: 'slim', age: 'old', scruffy: true, beard: 'full', skin: '#e9c2a4', hair: '#cfc6a8', hairStyle: 'short', top: '#4e5a68', topType: 'jacket', inner: '#a89a80', bottom: '#2a2a30', shoes: '#4a3424', shoeType: 'leather' },
  vigile: {
    build: 'big', height: 1.06, age: 'adult', skin: '#9a6a46', hair: '#141210', hairStyle: 'buzz', hat: 'cap', hatColor: '#1c1c22',
    top: '#1e1e26', topType: 'polo', badge: true, bottom: '#1c1c22', shoes: '#0e0e10', shoeType: 'boot',
  },
  dede: {
    build: 'heavy', height: 1.02, age: 'old', skin: '#e2ae86', hair: '#8e8c88', hairStyle: 'bald', mustache: true,
    top: '#1e1e22', topType: 'tank', towel: '#efeae0', apron: '#ece4d4', apronType: 'waist', bottom: '#2a2a30', shoes: '#141414', shoeType: 'leather', holds: 'shaker',
  },
  serveuse: {
    build: 'slim', height: 0.97, age: 'young', female: true, skin: '#eec3a0', hair: '#4e2416', hairStyle: 'ponytail',
    top: '#f2efe8', topType: 'shirt', apron: '#1c1a1e', apronType: 'waist', bottom: '#1c1a1e', shoes: '#141012', shoeType: 'leather', holds: 'tray',
  },
  videur: {
    build: 'big', height: 1.08, age: 'adult', skin: '#7a5034', hair: '#7a5034', hairStyle: 'bald', shades: true, beard: 'goatee',
    top: '#121214', topType: 'tshirt', bottom: '#121214', shoes: '#050505', shoeType: 'boot',
  },
  dj: {
    build: 'slim', height: 1, age: 'young', skin: '#eec0a0', hair: '#2f7a8e', hairStyle: 'curly', headphones: true,
    top: '#262634', topType: 'hoodie', inner: '#5aa87a', bottom: '#2a3044', bottomType: 'jeans', shoes: '#e9e6df', shoeType: 'sneaker',
  },
  sbire: {
    build: 'average', age: 'young', skin: '#e8b994', hair: '#3a2a1e', hairStyle: 'buzz', hat: 'beanie', hatColor: '#4f6e34',
    top: '#5a7a3a', topType: 'tracksuit', inner: '#e4ead0', bottom: '#4a6230', shoes: '#e9e6df', shoeType: 'sneaker', badge: 'leaf',
  },
  pharmacienne: {
    build: 'slim', height: 0.99, age: 'adult', female: true, skin: '#c48e68', hair: '#2a1a12', hairStyle: 'bun', glasses: true,
    top: '#3a8a5a', topType: 'tshirt', coat: '#f4f2ec', bottom: '#3a3a48', shoes: '#ecebe6', shoeType: 'sneaker',
  },
  epicier: {
    build: 'heavy', height: 0.99, age: 'adult', skin: '#b8825e', hair: '#141210', hairStyle: 'short', beard: 'full',
    top: '#33507a', topType: 'polo', apron: '#c8701e', apronType: 'waist', bottom: '#26262e', shoes: '#2a1a10', shoeType: 'boot',
  },
  kevin: {
    build: 'slim', height: 1.02, age: 'young', skin: '#eec3a0', hair: '#d8b25a', hairStyle: 'wild',
    top: '#4a8ab0', topType: 'jacket', inner: '#f2efe8', bottom: '#262c40', bottomType: 'jeans', shoes: '#b83a32', shoeType: 'sneaker', eyes: '#3a6a9a',
  },
  vigneronne: {
    build: 'stocky', height: 0.96, age: 'adult', female: true, skin: '#d9a07a', hair: '#5a3a22', hairStyle: 'bun',
    top: '#6e4a6a', topType: 'shirt', apron: '#5a3a22', apronType: 'bib', bottom: '#3a3a42', shoes: '#3a2a1a', shoeType: 'boot', holds: 'glass',
  },
  jardinier: {
    build: 'stocky', age: 'old', skin: '#e2ae86', hair: '#c8c4bc', hairStyle: 'short', hat: 'cap', hatColor: '#2e6a3a', mustache: true,
    top: '#3e6a3a', topType: 'polo', bottom: '#5a5040', shoes: '#3a2a1a', shoeType: 'boot',
  },
  vendangeur: {
    build: 'average', age: 'adult', skin: '#c8906a', hair: '#2a1a12', hairStyle: 'short', hat: 'cap', hatColor: '#c8a050', beard: 'stubble',
    top: '#4a6a8a', topType: 'tshirt', bottom: '#3a4a5a', bottomType: 'jeans', shoes: '#3a2a1a', shoeType: 'boot', backpack: '#6a5a3a',
  },
  vendangeuse: {
    build: 'slim', age: 'young', female: true, skin: '#eec3a0', hair: '#a8562a', hairStyle: 'ponytail', hat: 'cap', hatColor: '#f2ece0',
    top: '#c0603a', topType: 'tshirt', bottom: '#33405a', bottomType: 'jeans', shoes: '#3a2a1a', shoeType: 'boot',
  },
  golfeur: {
    build: 'average', height: 1.03, age: 'adult', skin: '#eec3a0', hair: '#c8a050', hairStyle: 'slick', hat: 'cap', hatColor: '#f2f2ee',
    top: '#e8eef4', topType: 'polo', bottom: '#d8ccb0', shoes: '#f2f2ee', shoeType: 'leather',
  },
  oenologue: {
    build: 'slim', height: 1.02, age: 'adult', female: true, skin: '#e6b898', hair: '#1e1612', hairStyle: 'long', glasses: true, earrings: true,
    top: '#2a2a32', topType: 'blouse', coat: '#6e1a26', bottom: '#2a2a32', shoes: '#141012', shoeType: 'leather', holds: 'tastevin',
  },
  pretre: {
    build: 'heavy', age: 'old', skin: '#e9c2a4', hair: '#8a8884', hairStyle: 'bald', glasses: true,
    top: '#2a2420', topType: 'sweater', coat: '#3a2a1e', bottom: '#2a2420', shoes: '#141012', shoeType: 'leather',
  },
  buvette: {
    build: 'heavy', age: 'adult', female: true, skin: '#e0ae88', hair: '#c88a3a', hairStyle: 'bun', earrings: true,
    top: '#3a7a8a', topType: 'tshirt', apron: '#f2ece0', apronType: 'bib', bottom: '#33334a', bottomType: 'skirt', shoes: '#2a2a2a', holds: 'glass',
  },
  marchande: {
    build: 'stocky', age: 'old', female: true, skin: '#cf9a76', hair: '#9a9894', hairStyle: 'bun',
    top: '#8a4a2a', topType: 'sweater', apron: '#2e5a8a', apronType: 'waist', bottom: '#3a3a42', shoes: '#2a1a10', shoeType: 'boot',
  },
  joggeuse: {
    build: 'slim', age: 'young', female: true, skin: '#9a6a46', hair: '#141210', hairStyle: 'ponytail', headphones: true,
    top: '#d8405a', topType: 'tank', bottom: '#1e1e26', shoes: '#f2f2ee', shoeType: 'sneaker',
  },
  touriste: {
    build: 'heavy', height: 1.04, age: 'adult', skin: '#f2c9a8', hair: '#e8d8a0', hairStyle: 'short', hat: 'cap', hatColor: '#e8d8a0', mustache: true,
    top: '#e8a040', topType: 'shirt', bottom: '#d8ccb0', shoes: '#8a6a4a', shoeType: 'leather', backpack: '#3a5a8a',
  },
  livreur: {
    build: 'slim', age: 'young', skin: '#a8724a', hair: '#141210', hairStyle: 'buzz', hat: 'cap', hatColor: '#d8a020',
    top: '#d8a020', topType: 'jacket', inner: '#1e1e22', bottom: '#1e1e22', bottomType: 'jeans', shoes: '#e9e6df', shoeType: 'sneaker', backpack: '#d8a020',
  },
  // ---------- Zone 4 : Quai des Chais et Distillerie ----------
  camomille: {
    build: 'slim', height: 1.04, age: 'old', female: true, skin: '#ecc6a8', hair: '#e8e2d0', hairStyle: 'long', glasses: true, earrings: true,
    top: '#d8c870', topType: 'blouse', coat: '#7a9a4a', bottom: '#5a7a3a', bottomType: 'skirt', shoes: '#6a5a3a', shoeType: 'leather', holds: 'glass', badge: 'leaf',
  },
  verveine: {
    build: 'slim', age: 'young', female: true, skin: '#c48e68', hair: '#1e1612', hairStyle: 'ponytail', hat: 'beanie', hatColor: '#3a5a2a', shades: true,
    top: '#3e5a2a', topType: 'jacket', inner: '#e4ead0', bottom: '#2a3a20', bottomType: 'jeans', shoes: '#1e1e1e', shoeType: 'boot', badge: 'leaf',
  },
  sbire_f: {
    build: 'average', age: 'young', female: true, skin: '#e6b48e', hair: '#8a4a2a', hairStyle: 'bun', hat: 'beanie', hatColor: '#4f6e34',
    top: '#5a7a3a', topType: 'tracksuit', inner: '#e4ead0', bottom: '#4a6230', shoes: '#e9e6df', shoeType: 'sneaker', badge: 'leaf',
  },
  ouvrier: {
    build: 'stocky', age: 'adult', skin: '#b8825e', hair: '#2a1a12', hairStyle: 'short', hat: 'cap', hatColor: '#e0a020', beard: 'stubble',
    top: '#2e4a6a', topType: 'jacket', inner: '#e07a20', bottom: '#2e4a6a', shoes: '#3a2a1a', shoeType: 'boot',
  },
  contremaitre: {
    build: 'heavy', height: 1.03, age: 'old', skin: '#e2ae86', hair: '#b8b4ac', hairStyle: 'bald', mustache: true, hat: 'cap', hatColor: '#f2f2ee',
    top: '#e8e4dc', topType: 'shirt', vest: '#e07a20', bottom: '#3a3a42', shoes: '#2a1a10', shoeType: 'boot',
  },
  cantiniere: {
    build: 'heavy', age: 'adult', female: true, skin: '#a8724a', hair: '#141210', hairStyle: 'bun', earrings: true,
    top: '#c84a3a', topType: 'tshirt', apron: '#f2ece0', apronType: 'bib', bottom: '#33334a', shoes: '#2a2a2a', shoeType: 'sneaker', holds: 'tray',
  },
  distillateur: {
    build: 'slim', height: 0.97, age: 'old', skin: '#e9c2a4', hair: '#e0dcd2', hairStyle: 'short', beard: 'full', glasses: true,
    top: '#6a4a2a', topType: 'sweater', apron: '#3a2a1e', apronType: 'bib', bottom: '#2a2420', shoes: '#141012', shoeType: 'leather', holds: 'flask',
  },
  villageois: {
    build: 'average', age: 'adult', skin: '#d9a07a', hair: '#2a1a10', hairStyle: 'short', top: '#4a7a5a', topType: 'tshirt', bottom: '#5a4a3a', shoes: '#3a2a1a',
  },  // Terroir Gascon (chapitre 5) : bandas en blanc et rouge, gens des Landes et de la Bastide
  chef_banda: {
    build: 'heavy', height: 1.04, age: 'adult', skin: '#e2ae86', hair: '#2a1a10', hairStyle: 'short', mustache: true, hat: 'beanie', hatColor: '#1c1c22',
    top: '#f2efe8', topType: 'shirt', tie: '#c0281e', bottom: '#f2efe8', shoes: '#141012', shoeType: 'leather',
  },
  bandero: {
    build: 'slim', age: 'young', skin: '#eec3a0', hair: '#3a2416', hairStyle: 'wild', hat: 'beanie', hatColor: '#c0281e',
    top: '#f2efe8', topType: 'tshirt', tie: '#c0281e', bottom: '#f2efe8', shoes: '#e8e4dc', shoeType: 'sneaker',
  },
  bandera: {
    build: 'average', age: 'young', female: true, skin: '#d9a07a', hair: '#1e1612', hairStyle: 'ponytail', earrings: true,
    top: '#f2efe8', topType: 'blouse', tie: '#c0281e', bottom: '#f2efe8', bottomType: 'skirt', shoes: '#141012', shoeType: 'leather',
  },
  chasseur: {
    build: 'stocky', age: 'old', skin: '#d9a07a', hair: '#8a8884', hairStyle: 'short', beard: 'stubble', hat: 'cap', hatColor: '#4a5a2a',
    top: '#5a6a3a', topType: 'jacket', inner: '#8a6a4a', bottom: '#4a4a32', shoes: '#3a2a1a', shoeType: 'boot',
  },
  gemmeur: {
    build: 'slim', age: 'old', skin: '#cf9a76', hair: '#cfc6a8', hairStyle: 'short', mustache: true, hat: 'beanie', hatColor: '#2a2a30',
    top: '#6a4a2a', topType: 'shirt', apron: '#8a6a3a', apronType: 'bib', bottom: '#3a3a42', shoes: '#2a1a10', shoeType: 'boot',
  },
  randonneuse: {
    build: 'slim', age: 'young', female: true, skin: '#eec3a0', hair: '#b0602a', hairStyle: 'ponytail', hat: 'cap', hatColor: '#2e6a8a',
    top: '#e86a2a', topType: 'tshirt', bottom: '#3a4a5a', shoes: '#5a5a5a', shoeType: 'boot', backpack: '#2e5a3a',
  },
  mamie_lou: {
    build: 'heavy', height: 0.92, age: 'old', female: true, skin: '#e9c2a4', hair: '#e8e6e2', hairStyle: 'bun', glasses: true,
    top: '#4a5a8a', topType: 'sweater', apron: '#f2ece0', apronType: 'bib', bottom: '#2a2a3a', bottomType: 'skirt', shoes: '#2a1a10', shoeType: 'leather', holds: 'glass',
  },
  gaston: {
    build: 'stocky', height: 1.02, age: 'old', skin: '#d9a07a', hair: '#cfc6a8', hairStyle: 'short', mustache: true, hat: 'beanie', hatColor: '#1c1c22',
    top: '#f2efe8', topType: 'shirt', vest: '#c0281e', tie: '#c0281e', bottom: '#f2efe8', shoes: '#141012', shoeType: 'leather', badge: true,
  },
  maire: {
    build: 'heavy', age: 'old', skin: '#eec0a0', hair: '#8a8884', hairStyle: 'bald', glasses: true,
    top: '#2a2a3a', topType: 'jacket', inner: '#f2efe8', tie: '#2a4a8a', bottom: '#2a2a3a', shoes: '#141012', shoeType: 'leather', badge: true,
  },
  aubergiste: {
    build: 'big', age: 'adult', skin: '#e2ae86', hair: '#2a1a10', hairStyle: 'buzz', beard: 'full',
    top: '#8a2a28', topType: 'polo', apron: '#f2ece0', apronType: 'waist', bottom: '#2a2a30', shoes: '#141412', shoeType: 'leather', holds: 'tray',
  },
  cuisiniere: {
    build: 'heavy', age: 'old', female: true, skin: '#e0ae88', hair: '#5a3a2a', hairStyle: 'bun',
    top: '#6a8a5a', topType: 'blouse', apron: '#f2ece0', apronType: 'bib', bottom: '#3a3a42', bottomType: 'skirt', shoes: '#2a1a10', shoeType: 'leather',
  },
  pelotari: {
    build: 'slim', height: 1.05, age: 'young', skin: '#d9a07a', hair: '#141210', hairStyle: 'slick',
    top: '#f2efe8', topType: 'polo', bottom: '#f2efe8', shoes: '#e8e4dc', shoeType: 'sneaker', tie: '#c0281e',
  },
  ecarteur: {
    build: 'slim', height: 1.04, age: 'young', skin: '#e6b898', hair: '#3a2416', hairStyle: 'curly',
    top: '#f2efe8', topType: 'shirt', vest: '#2a5a3a', bottom: '#f2efe8', shoes: '#e8e4dc', shoeType: 'sneaker',
  },
  // Conseil des 4 Grammes (chapitre 6)
  baronne_bulles: {
    build: 'slim', height: 1.04, age: 'adult', female: true, skin: '#f0caa8', hair: '#e8d6a0', hairStyle: 'bun', earrings: true, glasses: true,
    top: '#d8c080', topType: 'blouse', coat: '#f4ecd8', bottom: '#2a2430', bottomType: 'skirt', shoes: '#1a1418', shoeType: 'leather', holds: 'glass', eyes: '#3a6a8a',
  },
  commandeur_tourbe: {
    build: 'big', height: 1.06, age: 'old', skin: '#d8a07a', hair: '#9a8a7a', hairStyle: 'short', beard: 'full', mustache: true,
    top: '#3a4a3a', topType: 'jacket', inner: '#c8b890', tie: '#6a2a1a', bottom: '#2a2a24', shoes: '#2a1a10', shoeType: 'boot', badge: true, holds: 'glass',
  },
  madame_anisette: {
    build: 'heavy', height: 0.96, age: 'old', female: true, skin: '#e9c2a4', hair: '#c8c4d8', hairStyle: 'curly', earrings: true,
    top: '#e8d040', topType: 'sweater', apron: '#2a6aa8', apronType: 'waist', bottom: '#2a3a6a', bottomType: 'skirt', shoes: '#2a2a2a', shoeType: 'leather', holds: 'glass', eyes: '#4a6a3a',
  },
  president_grand_cru: {
    build: 'stocky', height: 1.08, age: 'old', skin: '#e6b898', hair: '#e8e6e2', hairStyle: 'slick', mustache: true, glasses: true,
    top: '#f2efe8', topType: 'shirt', vest: '#5a1a2a', bowtie: '#d9b56a', coat: '#2a141c', bottom: '#1c181c', shoes: '#141012', shoeType: 'leather', badge: true, holds: 'tastevin',
  },
  ecarteuse: {
    build: 'slim', age: 'young', female: true, skin: '#eec3a0', hair: '#d6b25a', hairStyle: 'bun',
    top: '#f2efe8', topType: 'shirt', vest: '#2a3a7a', bottom: '#f2efe8', shoes: '#e8e4dc', shoeType: 'sneaker',
  },
};

// ---------- Couleurs ----------
function shade(hex, f) {
  const n = parseInt(String(hex).slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
  return `rgb(${c.join(',')})`;
}
function rgba(hex, a) {
  const n = parseInt(String(hex).slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Couleurs légèrement désaturées (sauf la peau) pour un rendu sobre. */
const toneCache = new Map();
function mute(hex) {
  if (typeof hex !== 'string' || !hex.startsWith('#')) return hex;
  const n = parseInt(hex.slice(1), 16);
  let [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
  const grey = (r + g + b) / 3;
  [r, g, b] = [r, g, b].map((v) => Math.round((v + (grey - v) * 0.15) * 0.96));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
function toned(s) {
  if (!toneCache.has(s)) {
    const o = {};
    for (const [k, v] of Object.entries(s)) o[k] = k === 'skin' ? v : mute(v);
    toneCache.set(s, o);
  }
  return toneCache.get(s);
}

// ---------- Morphologies ----------
const BUILDS = {
  //          épaules taille hanches ventre jambes bras
  slim:    { sh: 3.1, wa: 2.3, hi: 2.4, belly: 0, leg: 1.9, arm: 1.45 },
  average: { sh: 3.4, wa: 2.7, hi: 2.7, belly: 0.1, leg: 2.1, arm: 1.6 },
  stocky:  { sh: 3.8, wa: 3.2, hi: 3.0, belly: 0.3, leg: 2.35, arm: 1.8 },
  heavy:   { sh: 3.8, wa: 3.9, hi: 3.5, belly: 0.9, leg: 2.4, arm: 1.85 },
  big:     { sh: 4.5, wa: 3.4, hi: 3.1, belly: 0.2, leg: 2.6, arm: 2.15 },
};

// ---------- Primitives de dessin ----------
/** Segment de membre effilé (cuisse, avant-bras…) aux extrémités arrondies. */
function taper(ctx, x1, y1, x2, y2, w1, w2, fill) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2);
  ctx.lineTo(x2 + nx * w2 / 2, y2 + ny * w2 / 2);
  ctx.lineTo(x2 - nx * w2 / 2, y2 - ny * w2 / 2);
  ctx.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2);
  ctx.closePath();
  ctx.moveTo(x1 + w1 / 2, y1);
  ctx.arc(x1, y1, w1 / 2, 0, Math.PI * 2);
  ctx.moveTo(x2 + w2 / 2, y2);
  ctx.arc(x2, y2, w2 / 2, 0, Math.PI * 2);
  ctx.fill();
}

function shoe(ctx, x, y, dir, s, lift = 0) {
  const side = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.fillStyle = s.shoes;
  if (side) {
    // Chaussure de profil : bout arrondi vers l'avant, talon
    ctx.beginPath();
    ctx.moveTo(-side * 1.1, 0.5); ctx.lineTo(-side * 1.1, -0.9);
    ctx.quadraticCurveTo(side * 0.4, -1.2, side * 1.6, -0.2);
    ctx.quadraticCurveTo(side * 2.2, 0.4, side * 1.6, 0.6);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.roundRect(-1.2, -1, 2.4, 1.6, [1, 1, 0.4, 0.4]); ctx.fill();
  }
  // Semelle
  ctx.fillStyle = s.shoeType === 'sneaker' ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.4)';
  if (side) ctx.fillRect(side > 0 ? -1.1 : -1.7, 0.25, 2.8, 0.4);
  else ctx.fillRect(-1.2, 0.3, 2.4, 0.35);
  if (s.shoeType === 'leather') { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(side ? side * 0.6 - 0.3 : -0.6, -0.8, 0.6, 0.25); }
  ctx.restore();
}

// ---------- Personnage debout ----------
/**
 * Dessine un personnage. (x, y) = coin haut-gauche de sa tuile.
 * walk : phase de marche (0 = immobile, sinon valeur qui avance avec le temps).
 * look : -1/0/1, léger regard de côté (yeux et tête).
 */
export function drawCharacter(ctx, x, y, style, dir = 'down', walk = 0, t = 0, look = 0) {
  const base = typeof style === 'string' ? STYLES[style] ?? STYLES.villageois : style;
  const s = toned(base);
  const B = BUILDS[s.build ?? 'average'];
  const hgt = s.height ?? 1;
  const moving = walk !== 0;
  const sw = moving ? Math.sin(walk) : 0;
  const breathe = Math.sin(t / 900) * 0.15;
  const bob = moving ? -Math.abs(Math.cos(walk)) * 0.55 : breathe;
  const side = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const back = dir === 'up';
  const old = s.age === 'old';
  const cx = x + 8;
  const G = y + 15.2;
  // Repères verticaux du corps
  const hipY = G - 6.6 * hgt + bob * 0.3;
  const kneeY = G - 3.4 * hgt;
  const waistY = G - 8.2 * hgt + bob;
  const shY = G - 12.5 * hgt + bob + (old ? 0.3 : 0);
  const headY = G - 15.6 * hgt + bob + (old ? 0.5 : 0);
  const headX = cx + (old ? side * 0.5 : 0) + look * 0.25;
  const line = 'rgba(25,18,16,.5)';
  const clothes = s.coat ?? s.top;

  ctx.save();
  // Ombre au sol
  const shadow = ctx.createRadialGradient(cx, G, 0, cx, G, B.sh + 2.5);
  shadow.addColorStop(0, 'rgba(0,0,0,.34)'); shadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath(); ctx.ellipse(cx, G, B.sh + 2.5, 1.9, 0, 0, Math.PI * 2); ctx.fill();

  // Cheveux longs / queue de cheval : derrière la tête et le dos
  drawHairBack(ctx, s, headX, headY, dir, side);
  // Sac à dos derrière le corps (profil)
  if (s.backpack && side) drawBackpack(ctx, s, cx, shY, waistY, side, false);

  // ---- Jambes ----
  const legCol = s.bottom;
  const legShade = shade(legCol, -0.22);
  const sep = B.hi * 0.45;
  const drawLegsFront = () => {
    for (const k of [-1, 1]) {
      const lift = Math.max(0, k * sw) * 1.2;
      const hx = cx + k * sep, kx = cx + k * (sep + 0.15), ax = cx + k * sep;
      const col = k < 0 ? legShade : legCol;
      taper(ctx, hx, hipY, kx, kneeY - lift * 0.5, B.leg, B.leg * 0.82, col);
      taper(ctx, kx, kneeY - lift * 0.5, ax, G - 1.2 - lift, B.leg * 0.82, B.leg * 0.66, col);
      if (s.bottomType === 'jeans') { ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(hx + k * 0.6, hipY + 0.5); ctx.lineTo(ax + k * 0.4, G - 1.6 - lift); ctx.stroke(); }
      shoe(ctx, ax, G - 0.4, dir, s, lift);
    }
  };
  const drawLegsSide = () => {
    // La jambe opposée (plus sombre) d'abord, puis la jambe visible
    for (const k of [-1, 1]) {
      const stride = sw * 2.3 * k;
      const ax = cx + stride * side, ay = G - 1.1 - (stride * side < 0 ? Math.abs(sw) * 0.5 : 0);
      const kx = (cx + ax) / 2 + side * 0.7, ky = kneeY;
      const col = k > 0 ? legCol : legShade;
      taper(ctx, cx - side * 0.3, hipY, kx, ky, B.leg, B.leg * 0.82, col);
      taper(ctx, kx, ky, ax, ay, B.leg * 0.82, B.leg * 0.66, col);
      shoe(ctx, ax, G - 0.4, dir, s, 0);
    }
  };

  if (side) drawLegsSide(); else drawLegsFront();
  if (s.bottomType === 'skirt') {
    // Jupe évasée par-dessus les jambes
    ctx.fillStyle = s.bottom;
    const top = hipY - 1.2, bot = kneeY - 0.2, wTop = B.hi * 0.95, wBot = B.hi * 1.3;
    ctx.beginPath();
    ctx.moveTo(cx - wTop, top); ctx.lineTo(cx + wTop, top);
    ctx.quadraticCurveTo(cx + wBot, (top + bot) / 2, cx + wBot, bot);
    ctx.lineTo(cx - wBot, bot);
    ctx.quadraticCurveTo(cx - wBot, (top + bot) / 2, cx - wTop, top);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 0.25;
    for (const f of [-0.4, 0.4]) { ctx.beginPath(); ctx.moveTo(cx + f * wTop, top + 1); ctx.lineTo(cx + f * wBot * 1.1, bot); ctx.stroke(); }
  }

  // ---- Bras ----
  const sleeveFull = !['tshirt', 'tank', 'polo'].includes(s.topType) || !!s.coat;
  const drawArm = (sx, sy, ex, ey, hx, hy, dark) => {
    const upper = s.topType === 'tank' && !s.coat ? s.skin : clothes;
    const fore = sleeveFull ? clothes : s.skin;
    const d = (c) => (dark ? shade(c, -0.2) : c);
    taper(ctx, sx, sy, ex, ey, B.arm, B.arm * 0.85, d(upper));
    if (!sleeveFull && s.topType !== 'tank') {
      // Manche courte : la manche couvre le haut du bras
      taper(ctx, sx, sy, sx + (ex - sx) * 0.55, sy + (ey - sy) * 0.55, B.arm * 1.1, B.arm * 1.04, d(clothes));
    }
    taper(ctx, ex, ey, hx, hy, B.arm * 0.85, B.arm * 0.68, d(fore));
    ctx.fillStyle = dark ? shade(s.skin, -0.12) : s.skin;
    ctx.beginPath(); ctx.ellipse(hx, hy + 0.45, B.arm * 0.42, B.arm * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  };
  const armSwing = moving ? sw * 1.7 : 0;
  if (side) {
    const sx = cx - side * 0.2, sy = shY + 0.9;
    drawArm(sx, sy, sx - armSwing * side * 0.5 - side * 0.2, waistY, sx - armSwing * side - side * 0.1, hipY + 0.3, true);
  }

  // ---- Buste ----
  const shW = side ? B.sh * 0.62 : B.sh;
  const waW = side ? B.wa * 0.7 : B.wa;
  const hiW = side ? B.hi * 0.72 : B.hi;
  const torsoBottom = s.coat ? kneeY + 0.4 : hipY + 0.5;
  const belly = B.belly;
  const bodyPath = () => {
    ctx.beginPath();
    if (!side) {
      ctx.moveTo(cx - 0.9, shY - 0.7);
      ctx.quadraticCurveTo(cx - shW + 0.6, shY - 0.5, cx - shW, shY + 0.8);
      ctx.bezierCurveTo(cx - shW - 0.1, shY + 3, cx - waW - belly, waistY - 0.5, cx - waW - belly * 0.6, waistY + 0.6);
      ctx.lineTo(cx - (s.coat ? hiW + 0.8 : hiW), torsoBottom);
      ctx.lineTo(cx + (s.coat ? hiW + 0.8 : hiW), torsoBottom);
      ctx.lineTo(cx + waW + belly * 0.6, waistY + 0.6);
      ctx.bezierCurveTo(cx + waW + belly, waistY - 0.5, cx + shW + 0.1, shY + 3, cx + shW, shY + 0.8);
      ctx.quadraticCurveTo(cx + shW - 0.6, shY - 0.5, cx + 0.9, shY - 0.7);
    } else {
      // Profil : dos droit, poitrine et ventre vers l'avant
      const f = side;
      ctx.moveTo(cx - f * shW, shY + 0.2);
      ctx.quadraticCurveTo(cx - f * shW, shY - 0.6, cx - f * 0.4, shY - 0.7);
      ctx.quadraticCurveTo(cx + f * shW, shY - 0.4, cx + f * shW, shY + 1.4);
      ctx.bezierCurveTo(cx + f * (shW + belly * 1.6), waistY - 1, cx + f * (waW + belly * 1.8), waistY + 0.5, cx + f * (hiW + belly * 0.5), torsoBottom);
      ctx.lineTo(cx - f * (hiW + (s.coat ? 0.6 : 0)), torsoBottom);
      ctx.lineTo(cx - f * shW, waistY);
    }
    ctx.closePath();
  };
  bodyPath();
  const tg = ctx.createLinearGradient(cx - shW, shY, cx + shW, torsoBottom);
  tg.addColorStop(0, shade(clothes, 0.1)); tg.addColorStop(0.55, clothes); tg.addColorStop(1, shade(clothes, -0.2));
  ctx.fillStyle = tg; ctx.fill();
  ctx.strokeStyle = line; ctx.lineWidth = 0.3; ctx.stroke();

  // Détails du haut
  ctx.save();
  bodyPath(); ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 0.3; // pli de tissu à la taille
  ctx.beginPath(); ctx.moveTo(cx - waW * 0.6, waistY - 0.6); ctx.quadraticCurveTo(cx - waW * 0.2, waistY + 0.2, cx - waW * 0.1, waistY - 0.2); ctx.stroke();
  if (!back) drawTopDetails(ctx, s, cx, shY, waistY, hipY, torsoBottom, shW, waW, side);
  else if (s.topType === 'hoodie') { ctx.fillStyle = shade(clothes, -0.12); ctx.beginPath(); ctx.ellipse(cx, shY + 0.6, 2.2, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();

  // Ceinture
  if (!s.coat && s.bottomType !== 'skirt' && !['hoodie', 'tracksuit', 'sweater'].includes(s.topType)) {
    ctx.fillStyle = 'rgba(25,18,14,.75)';
    ctx.fillRect(cx - hiW, hipY + 0.1, hiW * 2, 0.55);
    if (!side && !back) { ctx.fillStyle = '#b8a070'; ctx.fillRect(cx - 0.4, hipY + 0.05, 0.8, 0.65); }
  }

  if (s.apron && !back) drawApron(ctx, s, cx, shY, waistY, kneeY, side, B);
  if (s.backpack && back) drawBackpack(ctx, s, cx, shY, waistY, 0, true);
  if (s.backpack && !back && !side) {
    // Bretelles visibles de face
    ctx.strokeStyle = shade(s.backpack, -0.25); ctx.lineWidth = 0.55;
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + k * (shW - 1.1), shY - 0.2); ctx.quadraticCurveTo(cx + k * (shW - 0.7), shY + 2.5, cx + k * (shW - 0.5), waistY); ctx.stroke(); }
  }
  if (s.towel && !back) { // serviette sur l'épaule
    ctx.fillStyle = s.towel;
    const tx = side ? cx - side * 0.6 : cx + shW - 1;
    ctx.beginPath(); ctx.roundRect(tx - 0.8, shY - 0.8, 1.8, side ? 4 : 5, 0.4); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(tx - 0.8, shY + 1.2, 1.8, 0.3);
  }

  // Bras avant
  if (!side) {
    for (const k of [-1, 1]) {
      const sx = cx + k * (shW - 0.55), sy = shY + 0.9;
      const swingK = moving ? k * sw * 0.7 : 0;
      drawArm(sx, sy, cx + k * (shW + 0.25 + belly * 0.5), waistY - 0.2 - swingK * 0.3, cx + k * (shW + 0.05 + belly * 0.4), hipY + 0.4 - swingK, false);
    }
  } else {
    const sx = cx + side * 0.2, sy = shY + 0.9;
    drawArm(sx, sy, sx + armSwing * side * 0.5 + side * 0.1, waistY, sx + armSwing * side + side * 0.2, hipY + 0.3, false);
  }

  if (s.holds && !back) {
    const hx = side ? cx + side * 0.4 + armSwing * side : cx + shW + 0.05 + belly * 0.4;
    drawHeld(ctx, s.holds, hx, hipY + 0.2);
  }

  // ---- Cou et tête ----
  ctx.fillStyle = shade(s.skin, -0.14);
  const neckW = B.sh > 4 ? 2.4 : 1.7;
  ctx.beginPath(); ctx.roundRect(headX - neckW / 2, headY + 2.2, neckW, Math.max(0.6, shY - headY - 1.6), 0.4); ctx.fill();
  if (!back) drawCollar(ctx, s, cx, shY, side);
  drawHead(ctx, s, headX, headY, dir, side, t, x, look);
  ctx.restore();
}

// ---------- Détails des vêtements ----------
function drawTopDetails(ctx, s, cx, shY, waistY, hipY, bottom, shW, waW, side) {
  const accent = s.inner ?? shade(s.top, 0.25);
  ctx.lineWidth = 0.3;
  if (s.coat) {
    // Blouse : ouverte sur la chemise, revers, poches, stylo
    if (!side) {
      ctx.fillStyle = s.top;
      ctx.beginPath(); ctx.moveTo(cx - 1.4, shY - 0.6); ctx.lineTo(cx + 1.4, shY - 0.6); ctx.lineTo(cx + 0.8, waistY + 1); ctx.lineTo(cx - 0.8, waistY + 1); ctx.fill();
      if (s.tie) { ctx.fillStyle = s.tie; ctx.beginPath(); ctx.moveTo(cx - 0.35, shY); ctx.lineTo(cx + 0.35, shY); ctx.lineTo(cx + 0.5, waistY - 0.5); ctx.lineTo(cx, waistY + 0.2); ctx.lineTo(cx - 0.5, waistY - 0.5); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,.2)';
      ctx.beginPath(); ctx.moveTo(cx - 1.5, shY - 0.5); ctx.lineTo(cx - 0.6, waistY + 1); ctx.lineTo(cx - 0.6, bottom); ctx.moveTo(cx + 1.5, shY - 0.5); ctx.lineTo(cx + 0.6, waistY + 1); ctx.lineTo(cx + 0.6, bottom); ctx.stroke();
      ctx.strokeRect(cx - waW - 0.2, hipY + 0.6, 1.8, 1.5); ctx.strokeRect(cx + waW - 1.6, hipY + 0.6, 1.8, 1.5);
      ctx.strokeRect(cx - shW + 0.9, shY + 2, 1.5, 1.2);
      ctx.fillStyle = '#2a4a8a'; ctx.fillRect(cx - shW + 1.1, shY + 1.4, 0.3, 1);
    } else {
      ctx.strokeStyle = 'rgba(0,0,0,.2)';
      ctx.beginPath(); ctx.moveTo(cx + side * 1.2, shY); ctx.lineTo(cx + side * 1.6, bottom); ctx.stroke();
    }
    return;
  }
  switch (s.topType) {
    case 'jacket':
    case 'tracksuit':
      if (!side) {
        // Veste ouverte : le haut du dessous visible au centre
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.moveTo(cx - 1.2, shY - 0.6); ctx.lineTo(cx + 1.2, shY - 0.6); ctx.lineTo(cx + 0.9, hipY + 1); ctx.lineTo(cx - 0.9, hipY + 1); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.28)';
        ctx.beginPath(); ctx.moveTo(cx - 1.2, shY - 0.4); ctx.lineTo(cx - 0.9, hipY + 1); ctx.moveTo(cx + 1.2, shY - 0.4); ctx.lineTo(cx + 0.9, hipY + 1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - waW + 0.4, waistY + 0.6); ctx.lineTo(cx - 1.6, waistY + 1.2); ctx.moveTo(cx + waW - 0.4, waistY + 0.6); ctx.lineTo(cx + 1.6, waistY + 1.2); ctx.stroke();
      }
      if (s.topType === 'tracksuit') {
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.35;
        for (const k of side ? [side] : [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + k * shW * 0.95, shY + 1); ctx.lineTo(cx + k * waW * 0.95, hipY); ctx.stroke(); }
        if (s.badge === 'leaf' && !side) { ctx.fillStyle = '#c8e0a0'; ctx.beginPath(); ctx.ellipse(cx - 2, shY + 2, 0.7, 0.4, -0.6, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(cx - shW - 1, hipY - 0.1, shW * 2 + 2, 0.6);
      break;
    case 'hoodie':
      ctx.fillStyle = shade(s.top, -0.12);
      if (!side) {
        ctx.beginPath(); ctx.ellipse(cx, shY - 0.1, 1.8, 0.9, 0, 0, Math.PI); ctx.fill();
        ctx.strokeStyle = s.inner ?? '#e0dcd0'; ctx.lineWidth = 0.25;
        ctx.beginPath(); ctx.moveTo(cx - 0.5, shY + 0.4); ctx.lineTo(cx - 0.6, shY + 2.2); ctx.moveTo(cx + 0.5, shY + 0.4); ctx.lineTo(cx + 0.6, shY + 2.2); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.roundRect(cx - 1.8, waistY + 0.2, 3.6, 1.8, 0.6); ctx.fill();
      } else { ctx.beginPath(); ctx.ellipse(cx - side * 1.2, shY + 0.2, 1.2, 1.5, 0, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'shirt':
    case 'blouse':
      if (!side) {
        ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 0.25;
        ctx.beginPath(); ctx.moveTo(cx, shY + 0.3); ctx.lineTo(cx, hipY); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,.3)';
        for (let by = shY + 1.2; by < hipY; by += 1.4) { ctx.beginPath(); ctx.arc(cx + 0.25, by, 0.18, 0, Math.PI * 2); ctx.fill(); }
        if (s.tie) { ctx.fillStyle = s.tie; ctx.beginPath(); ctx.moveTo(cx - 0.35, shY); ctx.lineTo(cx + 0.35, shY); ctx.lineTo(cx + 0.5, waistY); ctx.lineTo(cx, waistY + 0.6); ctx.lineTo(cx - 0.5, waistY); ctx.fill(); }
      }
      if (s.vest) {
        ctx.fillStyle = s.vest;
        if (!side) {
          for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + k * (shW - 0.4), shY + 0.3); ctx.lineTo(cx + k * 0.5, shY + 2); ctx.lineTo(cx + k * 0.3, hipY + 0.6); ctx.lineTo(cx + k * (waW + 0.2), hipY + 0.6); ctx.fill(); }
          ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let by = shY + 3; by < hipY; by += 1.2) { ctx.beginPath(); ctx.arc(cx + 0.55, by, 0.16, 0, Math.PI * 2); ctx.fill(); }
        } else ctx.fillRect(cx - side * shW, shY + 0.4, shW * 1.6, hipY - shY);
      }
      break;
    case 'polo':
      if (!side) {
        ctx.fillStyle = shade(s.top, -0.1); ctx.fillRect(cx - 0.35, shY - 0.2, 0.7, 2);
        ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(cx, shY + 0.6, 0.16, 0, Math.PI * 2); ctx.arc(cx, shY + 1.3, 0.16, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'sweater':
      ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 0.25;
      for (let ry = shY + 1.4; ry < hipY; ry += 0.9) { ctx.beginPath(); ctx.moveTo(cx - shW, ry); ctx.lineTo(cx + shW, ry); ctx.stroke(); }
      ctx.fillStyle = shade(s.top, -0.15); ctx.fillRect(cx - shW, hipY - 0.6, shW * 2, 1.1);
      break;
    default:
  }
  if (s.badge === true && !side) { // porte-nom
    ctx.fillStyle = '#f2eee4'; ctx.fillRect(cx + 0.9, shY + 1.6, 1.7, 0.9);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(cx + 1.1, shY + 1.95, 1.2, 0.18);
  }
  if (s.bowtie && !side) {
    ctx.fillStyle = s.bowtie;
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx, shY - 0.1); ctx.lineTo(cx + k, shY - 0.6); ctx.lineTo(cx + k, shY + 0.4); ctx.closePath(); ctx.fill(); }
  }
}

function drawCollar(ctx, s, cx, shY, side) {
  const col = s.coat ?? s.top;
  if (['shirt', 'polo', 'blouse'].includes(s.topType) || s.coat) {
    ctx.fillStyle = shade(col, 0.05);
    if (!side) { for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + k * 0.1, shY - 0.5); ctx.lineTo(cx + k * 1.5, shY - 0.9); ctx.lineTo(cx + k * 1.1, shY + 0.6); ctx.closePath(); ctx.fill(); } }
    else { ctx.beginPath(); ctx.moveTo(cx - side * 0.8, shY - 1); ctx.lineTo(cx + side * 0.6, shY - 0.6); ctx.lineTo(cx + side * 0.2, shY + 0.4); ctx.fill(); }
  } else if (s.topType === 'tshirt' || s.topType === 'sweater' || s.topType === 'tank') {
    ctx.strokeStyle = shade(col, -0.25); ctx.lineWidth = 0.35;
    ctx.beginPath(); ctx.ellipse(cx, shY - 0.55, side ? 0.8 : 1.1, 0.5, 0, 0, Math.PI); ctx.stroke();
  } else if (s.topType === 'jacket' || s.topType === 'tracksuit') {
    ctx.fillStyle = shade(col, -0.1);
    if (!side) { for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + k * 1.2, shY - 0.7); ctx.lineTo(cx + k * 2.2, shY - 0.4); ctx.lineTo(cx + k * 1.3, shY + 1.4); ctx.fill(); } }
    else ctx.fillRect(cx - side * 0.9, shY - 0.9, 1.4, 1.2);
  }
}

function drawApron(ctx, s, cx, shY, waistY, kneeY, side, B) {
  ctx.fillStyle = s.apron;
  const w = side ? B.wa * 0.55 : Math.min(B.wa + B.belly * 0.4, 3.2) * 0.85;
  const offs = side ? side * (B.wa * 0.45 + B.belly) : 0;
  if (s.apronType === 'bib') {
    ctx.beginPath(); ctx.roundRect(cx - w * 0.75 + offs, shY + 1.2, w * 1.5, waistY - shY, 0.4); ctx.fill();
    ctx.strokeStyle = s.apron; ctx.lineWidth = 0.35;
    if (!side) { ctx.beginPath(); ctx.moveTo(cx - w * 0.7, shY + 1.3); ctx.lineTo(cx - 0.9, shY - 0.5); ctx.moveTo(cx + w * 0.7, shY + 1.3); ctx.lineTo(cx + 0.9, shY - 0.5); ctx.stroke(); }
  }
  ctx.fillStyle = s.apron;
  ctx.beginPath(); ctx.roundRect(cx - w + offs, waistY + 0.2, w * 2, kneeY - waistY + 0.8, [0.3, 0.3, 0.7, 0.7]); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 0.25;
  ctx.beginPath(); ctx.moveTo(cx + offs - w * 0.3, waistY + 1.5); ctx.lineTo(cx + offs - w * 0.35, kneeY + 0.6); ctx.moveTo(cx + offs + w * 0.4, waistY + 1.5); ctx.lineTo(cx + offs + w * 0.45, kneeY + 0.6); ctx.stroke();
  // Cordon de taille, nœud sur le côté
  ctx.fillStyle = shade(s.apron, -0.2);
  ctx.fillRect(cx - w - (side ? 0 : 0.5) + offs, waistY, w * 2 + (side ? 0 : 1), 0.5);
  if (side) { ctx.beginPath(); ctx.ellipse(cx - side * B.wa * 0.6, waistY + 0.3, 0.6, 0.35, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.strokeRect(cx + offs - w * 0.5, waistY + 1.6, w, 1.4); // poche
}

function drawBackpack(ctx, s, cx, shY, waistY, side, fromBack) {
  const g = ctx.createLinearGradient(cx - 3, shY, cx + 3, waistY);
  g.addColorStop(0, shade(s.backpack, 0.08)); g.addColorStop(1, shade(s.backpack, -0.22));
  ctx.fillStyle = g;
  if (fromBack) {
    ctx.beginPath(); ctx.roundRect(cx - 2.6, shY + 0.6, 5.2, waistY - shY + 1, 1.4); ctx.fill();
    ctx.fillStyle = shade(s.backpack, -0.2); ctx.beginPath(); ctx.roundRect(cx - 1.8, waistY - 1.5, 3.6, 2, 0.6); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 0.25; ctx.beginPath(); ctx.moveTo(cx - 2.4, shY + 2.2); ctx.lineTo(cx + 2.4, shY + 2.2); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.roundRect(cx - side * 2.4 - 1.4, shY + 0.6, 2.8, waistY - shY + 0.8, 1); ctx.fill();
  }
}

function drawHeld(ctx, kind, hx, hy) {
  if (kind === 'flask') {
    ctx.fillStyle = 'rgba(220,236,245,.9)';
    ctx.beginPath(); ctx.moveTo(hx - 0.4, hy - 2.4); ctx.lineTo(hx + 0.4, hy - 2.4); ctx.lineTo(hx + 1.4, hy + 0.9); ctx.lineTo(hx - 1.4, hy + 0.9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5aa86a'; ctx.beginPath(); ctx.moveTo(hx - 1.1, hy); ctx.lineTo(hx + 1.1, hy); ctx.lineTo(hx + 1.35, hy + 0.85); ctx.lineTo(hx - 1.35, hy + 0.85); ctx.fill();
  } else if (kind === 'shaker') {
    const g = ctx.createLinearGradient(hx - 1, 0, hx + 1, 0);
    g.addColorStop(0, '#8a929a'); g.addColorStop(0.45, '#e6eaee'); g.addColorStop(1, '#8a929a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(hx - 1.1, hy + 1.3); ctx.lineTo(hx - 0.8, hy - 2.2); ctx.lineTo(hx + 0.8, hy - 2.2); ctx.lineTo(hx + 1.1, hy + 1.3); ctx.fill();
    ctx.fillRect(hx - 0.55, hy - 3.2, 1.1, 1.1);
  } else if (kind === 'tastevin') {
    ctx.fillStyle = '#c8ced4'; ctx.beginPath(); ctx.ellipse(hx, hy - 0.3, 1.5, 0.75, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#6a1a24'; ctx.beginPath(); ctx.ellipse(hx, hy - 0.3, 1.05, 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a929a'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(hx, hy - 1); ctx.lineTo(hx, hy - 2.2); ctx.stroke();
  } else if (kind === 'tray') {
    ctx.fillStyle = '#9aa0a6'; ctx.beginPath(); ctx.ellipse(hx + 0.4, hy - 0.6, 2.2, 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(220,236,245,.85)'; ctx.fillRect(hx - 0.8, hy - 2.6, 0.9, 2); ctx.fillRect(hx + 0.6, hy - 2.4, 0.9, 1.8);
    ctx.fillStyle = '#c88a30'; ctx.fillRect(hx - 0.8, hy - 1.6, 0.9, 1);
  } else {
    ctx.fillStyle = 'rgba(220,236,245,.85)'; ctx.beginPath(); ctx.moveTo(hx - 0.8, hy - 2); ctx.lineTo(hx + 0.8, hy - 2); ctx.lineTo(hx + 0.6, hy + 0.8); ctx.lineTo(hx - 0.6, hy + 0.8); ctx.fill();
    ctx.fillStyle = '#b8782a'; ctx.fillRect(hx - 0.65, hy - 0.8, 1.3, 1.5);
  }
}

// ---------- Tête ----------
function headPath(ctx, hx, hy, side, wide = 0) {
  ctx.beginPath();
  if (!side) {
    const w = 2.45 + wide;
    ctx.moveTo(hx, hy - 3);
    ctx.bezierCurveTo(hx + w * 0.9, hy - 3, hx + w, hy - 1.6, hx + w, hy - 0.3);
    ctx.bezierCurveTo(hx + w, hy + 1.4, hx + w * 0.7, hy + 2.6, hx, hy + 2.95);
    ctx.bezierCurveTo(hx - w * 0.7, hy + 2.6, hx - w, hy + 1.4, hx - w, hy - 0.3);
    ctx.bezierCurveTo(hx - w, hy - 1.6, hx - w * 0.9, hy - 3, hx, hy - 3);
  } else {
    const f = side;
    // Profil : crâne, front, arête du nez, lèvres, menton, mâchoire, nuque
    ctx.moveTo(hx - f * 0.2, hy - 3);
    ctx.bezierCurveTo(hx + f * 1.6, hy - 3, hx + f * 2.3, hy - 2.2, hx + f * 2.3, hy - 1);
    ctx.lineTo(hx + f * 2.85, hy + 0.5);
    ctx.lineTo(hx + f * 2.3, hy + 0.75);
    ctx.lineTo(hx + f * 2.35, hy + 1.5);
    ctx.quadraticCurveTo(hx + f * 2.2, hy + 2.6, hx + f * 1.3, hy + 2.75);
    ctx.quadraticCurveTo(hx - f * 0.6, hy + 2.6, hx - f * 1.4, hy + 1.7);
    ctx.bezierCurveTo(hx - f * 2.6, hy + 1.2, hx - f * 2.8, hy - 1.6, hx - f * 0.2, hy - 3);
  }
  ctx.closePath();
}

function drawHead(ctx, s, hx, hy, dir, side, t, seed, look) {
  const back = dir === 'up';
  const old = s.age === 'old';
  const wide = (s.build === 'heavy' || s.build === 'big') ? 0.25 : 0;
  // Oreilles
  ctx.fillStyle = shade(s.skin, -0.1);
  if (!side) { ctx.beginPath(); ctx.ellipse(hx - 2.45 - wide, hy + 0.1, 0.5, 0.85, 0, 0, Math.PI * 2); ctx.ellipse(hx + 2.45 + wide, hy + 0.1, 0.5, 0.85, 0, 0, Math.PI * 2); ctx.fill(); }
  headPath(ctx, hx, hy, side, wide);
  const hg = ctx.createRadialGradient(hx - 0.8 + side * 0.6, hy - 1, 0.4, hx, hy, 3.8);
  hg.addColorStop(0, shade(s.skin, 0.07)); hg.addColorStop(0.7, s.skin); hg.addColorStop(1, shade(s.skin, -0.14));
  ctx.fillStyle = hg; ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,18,.45)'; ctx.lineWidth = 0.28; ctx.stroke();
  if (side) { ctx.fillStyle = shade(s.skin, -0.1); ctx.beginPath(); ctx.ellipse(hx - side * 0.5, hy + 0.2, 0.55, 0.85, 0, 0, Math.PI * 2); ctx.fill(); }

  if (!back) {
    ctx.save();
    headPath(ctx, hx, hy, side, wide); ctx.clip();
    ctx.fillStyle = 'rgba(80,40,30,.12)'; // ombre sous la mâchoire
    ctx.beginPath(); ctx.ellipse(hx + side * 0.3, hy + 2.6, 2.2, 0.8, 0, 0, Math.PI * 2); ctx.fill();
    if (s.beard === 'stubble' || (s.scruffy && !s.female)) { // barbe de trois jours
      ctx.fillStyle = rgba(s.hair, 0.28);
      ctx.beginPath(); ctx.ellipse(hx + side * 0.6, hy + 2, side ? 1.8 : 2.2, 1.3, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    drawFace(ctx, s, hx, hy, side, t, seed, look, old);
  }
  drawHairFront(ctx, s, hx, hy, dir, side, wide);
  if (s.headphones) {
    ctx.strokeStyle = '#18181c'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.arc(hx, hy - 0.4, 2.9, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.fillStyle = '#2a2a30';
    if (side >= 0) { ctx.beginPath(); ctx.roundRect(hx + 2.1, hy - 0.8, 1.2, 2, 0.5); ctx.fill(); }
    if (side <= 0) { ctx.beginPath(); ctx.roundRect(hx - 3.3, hy - 0.8, 1.2, 2, 0.5); ctx.fill(); }
  }
  if (s.hat === 'cap') {
    const g = ctx.createLinearGradient(0, hy - 3.6, 0, hy - 1);
    g.addColorStop(0, shade(s.hatColor, 0.12)); g.addColorStop(1, shade(s.hatColor, -0.12));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(hx, hy - 1.3, 2.75 + wide, 2.25, 0, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.2;
    ctx.beginPath(); ctx.moveTo(hx, hy - 3.5); ctx.lineTo(hx, hy - 1.3); ctx.stroke();
    ctx.fillStyle = shade(s.hatColor, -0.3);
    if (dir === 'down') { ctx.beginPath(); ctx.ellipse(hx, hy - 1.1, 2.7, 0.7, 0, 0, Math.PI); ctx.fill(); }
    else if (side) { ctx.beginPath(); ctx.ellipse(hx + side * 2.8, hy - 1.25, 1.8, 0.45, 0, 0, Math.PI * 2); ctx.fill(); }
  } else if (s.hat === 'beanie') {
    ctx.fillStyle = s.hatColor;
    ctx.beginPath(); ctx.ellipse(hx, hy - 1.2, 2.75, 2.4, 0, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(s.hatColor, -0.15); ctx.fillRect(hx - 2.75, hy - 1.6, 5.5, 1);
    ctx.strokeStyle = 'rgba(0,0,0,.15)'; ctx.lineWidth = 0.2;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(hx + i, hy - 3.4); ctx.lineTo(hx + i * 1.1, hy - 1.6); ctx.stroke(); }
  }
}

function drawFace(ctx, s, hx, hy, side, t, seed, look, old) {
  const eyes = side ? [hx + side * 1.55] : [hx - 1.05 + look * 0.2, hx + 1.05 + look * 0.2];
  const blink = Math.floor((t + seed * 131) / 140) % 34 === 0;
  const browCol = shade(s.hair, -0.25);
  for (const e of eyes) {
    if (blink) {
      ctx.strokeStyle = 'rgba(40,20,15,.8)'; ctx.lineWidth = 0.25;
      ctx.beginPath(); ctx.moveTo(e - 0.5, hy + 0.15); ctx.quadraticCurveTo(e, hy + 0.4, e + 0.5, hy + 0.15); ctx.stroke();
    } else {
      // Blanc de l'œil, iris, pupille, paupière supérieure
      ctx.fillStyle = '#f0ebe2';
      ctx.beginPath(); ctx.ellipse(e, hy + 0.1, side ? 0.38 : 0.55, 0.32, 0, 0, Math.PI * 2); ctx.fill();
      const ix = e + (side ? side * 0.12 : look * 0.15);
      ctx.fillStyle = s.eyes ?? '#4a3424';
      ctx.beginPath(); ctx.arc(ix, hy + 0.12, 0.27, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0e0a08';
      ctx.beginPath(); ctx.arc(ix, hy + 0.12, 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(30,16,12,.85)'; ctx.lineWidth = s.female ? 0.32 : 0.25;
      ctx.beginPath(); ctx.ellipse(e, hy + 0.1, side ? 0.4 : 0.58, 0.34, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    }
    ctx.strokeStyle = browCol; ctx.lineWidth = s.female ? 0.22 : 0.36;
    ctx.beginPath(); ctx.moveTo(e - 0.6, hy - 0.62); ctx.quadraticCurveTo(e, hy - 0.85, e + 0.6, hy - 0.7); ctx.stroke();
    if (old || s.scruffy) { // cernes
      ctx.strokeStyle = 'rgba(90,50,40,.3)'; ctx.lineWidth = 0.2;
      ctx.beginPath(); ctx.moveTo(e - 0.45, hy + 0.6); ctx.quadraticCurveTo(e, hy + 0.75, e + 0.45, hy + 0.6); ctx.stroke();
    }
  }
  if (!side) { // nez
    ctx.strokeStyle = shade(s.skin, -0.28); ctx.lineWidth = 0.25;
    ctx.beginPath(); ctx.moveTo(hx + 0.1, hy + 0.3); ctx.quadraticCurveTo(hx + 0.45, hy + 1.1, hx + 0.1, hy + 1.3); ctx.stroke();
    ctx.fillStyle = 'rgba(70,35,25,.3)'; ctx.beginPath(); ctx.ellipse(hx, hy + 1.35, 0.55, 0.18, 0, 0, Math.PI * 2); ctx.fill();
  }
  const mx = hx + side * 1.75, my = hy + 1.95;
  if (!s.mustache && s.beard !== 'full') { // bouche
    if (s.female) {
      ctx.fillStyle = '#a65a58';
      ctx.beginPath(); ctx.ellipse(mx, my, side ? 0.35 : 0.6, 0.22, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(100,45,38,.75)'; ctx.lineWidth = 0.26;
      ctx.beginPath(); ctx.moveTo(mx - (side ? 0.3 : 0.55), my); ctx.quadraticCurveTo(mx, my + 0.12, mx + (side ? 0.3 : 0.55), my); ctx.stroke();
    }
  }
  if (old) { // rides
    ctx.strokeStyle = 'rgba(100,60,45,.3)'; ctx.lineWidth = 0.18;
    ctx.beginPath(); ctx.moveTo(hx - 1.2, hy - 1.5); ctx.lineTo(hx + 1.2, hy - 1.5); ctx.moveTo(hx - 0.9, hy - 1.95); ctx.lineTo(hx + 0.9, hy - 1.95); ctx.stroke();
    if (!side) { ctx.beginPath(); ctx.moveTo(hx - 0.9, hy + 1.2); ctx.lineTo(hx - 1.2, hy + 2); ctx.moveTo(hx + 0.9, hy + 1.2); ctx.lineTo(hx + 1.2, hy + 2); ctx.stroke(); }
  }
  if (s.mustache) {
    ctx.fillStyle = s.hair;
    const w = side ? 0.6 : 1.2;
    ctx.beginPath(); ctx.moveTo(mx - w, my - 0.1); ctx.quadraticCurveTo(mx, my - 0.8, mx + w, my - 0.1); ctx.quadraticCurveTo(mx, my - 0.25, mx - w, my - 0.1); ctx.fill();
  }
  if (s.beard === 'full') {
    ctx.fillStyle = s.hair;
    ctx.beginPath();
    if (!side) {
      ctx.moveTo(hx - 2.3, hy + 0.2); ctx.quadraticCurveTo(hx - 2.3, hy + 3.2, hx, hy + 3.5); ctx.quadraticCurveTo(hx + 2.3, hy + 3.2, hx + 2.3, hy + 0.2);
      ctx.quadraticCurveTo(hx + 1.6, hy + 1.6, hx + 0.7, hy + 1.5); ctx.quadraticCurveTo(hx, hy + 1.2, hx - 0.7, hy + 1.5); ctx.quadraticCurveTo(hx - 1.6, hy + 1.6, hx - 2.3, hy + 0.2);
    } else {
      ctx.moveTo(hx - side * 0.8, hy + 0.3); ctx.quadraticCurveTo(hx - side * 0.6, hy + 3.2, hx + side * 1.6, hy + 3.2); ctx.quadraticCurveTo(hx + side * 2.6, hy + 2.4, hx + side * 2.2, hy + 1.4); ctx.lineTo(hx + side * 1.2, hy + 1.4);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.lineWidth = 0.15;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(hx + i * 0.7 + side, hy + 2); ctx.lineTo(hx + i * 0.6 + side, hy + 3); ctx.stroke(); }
  } else if (s.beard === 'goatee') {
    ctx.fillStyle = s.hair === s.skin ? '#2a1a12' : s.hair;
    ctx.beginPath(); ctx.ellipse(hx + side * 1.4, hy + 2.6, side ? 0.6 : 0.8, 0.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (s.glasses || s.shades) {
    ctx.strokeStyle = s.shades ? '#0a0a0a' : '#3a3a42'; ctx.lineWidth = 0.22;
    ctx.fillStyle = s.shades ? 'rgba(10,10,12,.95)' : 'rgba(200,225,240,.18)';
    for (const e of eyes) { ctx.beginPath(); ctx.roundRect(e - 0.75, hy - 0.4, 1.5, 1.05, 0.35); ctx.fill(); ctx.stroke(); }
    if (eyes.length === 2) { ctx.beginPath(); ctx.moveTo(eyes[0] + 0.75, hy - 0.05); ctx.quadraticCurveTo(hx, hy - 0.3, eyes[1] - 0.75, hy - 0.05); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(eyes[0] - side * 0.75, hy); ctx.lineTo(hx - side * 0.6, hy - 0.1); ctx.stroke(); }
    if (s.shades) { ctx.fillStyle = 'rgba(255,255,255,.25)'; for (const e of eyes) ctx.fillRect(e - 0.5, hy - 0.25, 0.4, 0.15); }
  }
  if (s.earrings && !side) {
    ctx.fillStyle = '#d4af37';
    ctx.beginPath(); ctx.arc(hx - 2.45, hy + 1.15, 0.28, 0, Math.PI * 2); ctx.arc(hx + 2.45, hy + 1.15, 0.28, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- Cheveux ----------
function hairFill(ctx, s, hy) {
  const g = ctx.createLinearGradient(0, hy - 3.4, 0, hy + 2);
  g.addColorStop(0, shade(s.hair, 0.16)); g.addColorStop(1, shade(s.hair, -0.18));
  return g;
}

function drawHairBack(ctx, s, hx, hy, dir, side) {
  if (!['long', 'ponytail'].includes(s.hairStyle)) return;
  ctx.fillStyle = hairFill(ctx, s, hy);
  if (s.hairStyle === 'long') {
    ctx.beginPath(); ctx.roundRect(hx - 2.7, hy - 1, 5.4, 5.6, [1, 1, 1.6, 1.6]); ctx.fill();
  } else if (dir === 'up' || side) {
    // Queue de cheval qui tombe dans le dos
    const px = side ? hx - side * 2.3 : hx;
    ctx.beginPath(); ctx.moveTo(px - 0.6, hy - 1.2); ctx.quadraticCurveTo(px - side * 1.4 - 0.8, hy + 2.5, px - side * 0.6, hy + 4.4); ctx.quadraticCurveTo(px + 0.9, hy + 2, px + 0.6, hy - 1.2); ctx.fill();
  }
}

function drawHairFront(ctx, s, hx, hy, dir, side, wide) {
  const back = dir === 'up';
  const st = s.hairStyle;
  ctx.fillStyle = hairFill(ctx, s, hy);
  const crown = (depth, extra = 0) => {
    // Calotte qui suit le crâne, ligne frontale irrégulière
    ctx.beginPath();
    if (!side) {
      ctx.moveTo(hx - 2.6 - wide - extra, hy + 0.3);
      ctx.bezierCurveTo(hx - 2.8 - wide - extra, hy - 3.4, hx + 2.8 + wide + extra, hy - 3.4, hx + 2.6 + wide + extra, hy + 0.3);
      ctx.quadraticCurveTo(hx + 2.1, hy - depth + 0.4, hx + 1.2, hy - depth);
      ctx.quadraticCurveTo(hx, hy - depth - 0.35, hx - 1.4, hy - depth + 0.1);
      ctx.quadraticCurveTo(hx - 2.2, hy - depth + 0.5, hx - 2.6 - wide - extra, hy + 0.3);
    } else {
      ctx.moveTo(hx + side * 2.2, hy - depth + 0.2);
      ctx.bezierCurveTo(hx + side * 2.2, hy - 3.6, hx - side * 3, hy - 3.4, hx - side * 2.8, hy + 0.8);
      ctx.quadraticCurveTo(hx - side * 1.6, hy + 1.6, hx - side * 0.9, hy + 0.2);
      ctx.quadraticCurveTo(hx - side * 0.2, hy - depth + 0.6, hx + side * 2.2, hy - depth + 0.2);
    }
    ctx.closePath(); ctx.fill();
  };
  const strands = (n = 5) => {
    ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 0.18;
    for (let i = 0; i < n; i++) { const a = -2.5 + i * 0.4; ctx.beginPath(); ctx.arc(hx - side * 0.5, hy + 0.4, 2.6, a, a + 0.5); ctx.stroke(); }
  };
  if (back) {
    if (st === 'bald') { ctx.beginPath(); ctx.ellipse(hx, hy + 0.8, 2.5, 1.2, 0, 0, Math.PI); ctx.fill(); return; }
    ctx.beginPath(); ctx.ellipse(hx, hy - 0.3, 2.6 + wide, st === 'buzz' ? 2.8 : 3.1, 0, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    if (st === 'bun') { ctx.beginPath(); ctx.arc(hx, hy - 2.8, 1.25, 0, Math.PI * 2); ctx.fill(); }
    if (st === 'wild' || st === 'curly') for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(hx + Math.cos(i * 0.9) * 2.4, hy - 1.4 + Math.sin(i * 1.7) * 1.1, 0.95, 0, Math.PI * 2); ctx.fill(); }
    strands();
    return;
  }
  switch (st) {
    case 'bald':
      // Couronne de cheveux sur les côtés, crâne qui brille
      if (!side) { ctx.beginPath(); ctx.ellipse(hx - 2.35, hy - 0.4, 0.5, 1.2, 0, 0, Math.PI * 2); ctx.ellipse(hx + 2.35, hy - 0.4, 0.5, 1.2, 0, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.beginPath(); ctx.ellipse(hx - side * 1.6, hy - 0.2, 1, 1.3, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(hx - 0.7 + side * 0.5, hy - 2.2, 0.9, 0.45, -0.3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'buzz':
      ctx.globalAlpha = 0.75; crown(1.8); ctx.globalAlpha = 1;
      break;
    case 'slick':
      crown(1.7);
      ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 0.22;
      ctx.beginPath(); ctx.moveTo(hx - 1.4, hy - 2.6); ctx.quadraticCurveTo(hx + 0.6, hy - 3.1, hx + 2, hy - 1.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - 1.6, hy - 2); ctx.quadraticCurveTo(hx + 0.4, hy - 2.6, hx + 1.9, hy - 1.2); ctx.stroke();
      break;
    case 'wild':
    case 'curly': {
      crown(1.2, 0.2);
      const n = st === 'curly' ? 11 : 8;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * 1.02 + (i / (n - 1)) * Math.PI * 0.96;
        ctx.beginPath(); ctx.arc(hx + Math.cos(a) * 2.7, hy - 0.5 + Math.sin(a) * 2.8, (st === 'curly' ? 0.85 : 1) + (i % 2) * 0.25, 0, Math.PI * 2); ctx.fill();
      }
      strands(4);
      break;
    }
    case 'ponytail':
      crown(1.4);
      ctx.fillStyle = 'rgba(160,40,40,.9)';
      if (side) ctx.fillRect(hx - side * 2.6 - 0.4, hy - 1.6, 0.8, 0.7);
      strands();
      break;
    case 'bun':
      crown(1.4);
      ctx.fillStyle = hairFill(ctx, s, hy);
      ctx.beginPath(); ctx.arc(hx - side * 1.3, hy - 3.1, 1.25, 0, Math.PI * 2); ctx.fill();
      strands(3);
      break;
    case 'long':
      crown(1.3);
      if (!side) { ctx.beginPath(); ctx.roundRect(hx - 2.9, hy - 0.5, 1, 4.4, 0.5); ctx.roundRect(hx + 1.9, hy - 0.5, 1, 4.4, 0.5); ctx.fill(); }
      strands();
      break;
    default: // short
      crown(1.5);
      if (side) { ctx.beginPath(); ctx.ellipse(hx - side * 1.5, hy - 0.5, 1.3, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
      strands(4);
  }
}

// ---------- Dresseur K.O. ----------
/**
 * Dresseur K.O. : assis par terre, adossé à une caisse, jambes allongées, tête tombée sur l'épaule,
 * bouteille vide couchée à côté. (x, y) = coin haut-gauche de sa tuile ; dir = côté vers lequel il regarde.
 */
export function drawKnockedOut(ctx, x, y, style, dir = 'right', t = 0) {
  const s = toned(STYLES[style] ?? STYLES.villageois);
  const B = BUILDS[s.build ?? 'average'];
  const f = dir === 'left' ? -1 : 1;
  const sdir = f > 0 ? 'right' : 'left';
  const cx = x + 8;
  const G = y + 15;
  const breathe = Math.sin(t / 1100) * 0.25;
  ctx.save();

  const sh = ctx.createRadialGradient(cx, G, 0, cx, G, 8);
  sh.addColorStop(0, 'rgba(0,0,0,.3)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(cx, G, 8, 2, 0, 0, Math.PI * 2); ctx.fill();

  // Caisse en bois contre laquelle il s'adosse
  const bx = cx - f * 6.2;
  ctx.fillStyle = '#6a4a2c'; ctx.fillRect(bx - 2.4, G - 6, 4.8, 6);
  ctx.fillStyle = '#7e5a36'; ctx.fillRect(bx - 2.4, G - 6, 4.8, 1);
  ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 0.25;
  ctx.strokeRect(bx - 2.4, G - 6, 4.8, 6); ctx.beginPath(); ctx.moveTo(bx - 2.4, G - 3); ctx.lineTo(bx + 2.4, G - 3); ctx.stroke();

  const hip = { x: cx - f * 2.6, y: G - 1.6 };
  const shoulder = { x: cx - f * 4.2, y: G - 8.2 + breathe };
  // Jambes : une repliée (genou levé), l'autre allongée
  const legCol = s.bottom, legDark = shade(legCol, -0.2);
  taper(ctx, hip.x, hip.y, cx + f * 1.6, G - 3.2, B.leg, B.leg * 0.82, legDark);
  taper(ctx, cx + f * 1.6, G - 3.2, cx + f * 3.4, G - 1.1, B.leg * 0.82, B.leg * 0.66, legDark);
  shoe(ctx, cx + f * 3.8, G - 0.3, sdir, s);
  taper(ctx, hip.x, hip.y + 0.3, cx + f * 2.6, G - 1.3, B.leg, B.leg * 0.8, legCol);
  taper(ctx, cx + f * 2.6, G - 1.3, cx + f * 5.4, G - 1, B.leg * 0.8, B.leg * 0.66, legCol);
  shoe(ctx, cx + f * 5.9, G - 0.3, sdir, s);

  // Buste affaissé
  const clothes = s.coat ?? s.top;
  const g = ctx.createLinearGradient(shoulder.x, shoulder.y, hip.x, hip.y);
  g.addColorStop(0, shade(clothes, 0.08)); g.addColorStop(1, shade(clothes, -0.18));
  taper(ctx, shoulder.x, shoulder.y + 1, hip.x, hip.y - 0.6, B.sh * 1.25, (B.hi + B.belly) * 1.15, g);
  if (s.topType === 'hoodie') { ctx.fillStyle = shade(clothes, -0.15); ctx.beginPath(); ctx.ellipse(shoulder.x - f * 0.6, shoulder.y + 0.4, 1.4, 1.1, 0, 0, Math.PI * 2); ctx.fill(); }

  // Tête tombée sur l'épaule, yeux fermés
  const hx = shoulder.x + f * 1.1, hy = shoulder.y - 2.3 + breathe * 0.5;
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(f * 0.55); ctx.translate(-hx, -hy);
  ctx.fillStyle = shade(s.skin, -0.14); ctx.fillRect(hx - 0.8, hy + 2, 1.6, 1.6);
  headPath(ctx, hx, hy, f, 0);
  const hg = ctx.createRadialGradient(hx - 0.5, hy - 1, 0.4, hx, hy, 3.6);
  hg.addColorStop(0, shade(s.skin, 0.05)); hg.addColorStop(1, shade(s.skin, -0.15));
  ctx.fillStyle = hg; ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,18,.45)'; ctx.lineWidth = 0.28; ctx.stroke();
  ctx.fillStyle = shade(s.skin, -0.1); ctx.beginPath(); ctx.ellipse(hx - f * 0.5, hy + 0.2, 0.55, 0.85, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); headPath(ctx, hx, hy, f, 0); ctx.clip();
  ctx.fillStyle = 'rgba(190,70,60,.16)'; ctx.beginPath(); ctx.ellipse(hx + f * 1.4, hy + 0.9, 1.2, 0.8, 0, 0, Math.PI * 2); ctx.fill(); // teint rougi
  if (!s.female) { ctx.fillStyle = rgba(s.hair, 0.25); ctx.beginPath(); ctx.ellipse(hx + f * 0.8, hy + 2, 1.8, 1.2, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(30,16,12,.8)'; ctx.lineWidth = 0.26;
  ctx.beginPath(); ctx.moveTo(hx + f * 1.1, hy + 0.15); ctx.quadraticCurveTo(hx + f * 1.55, hy + 0.4, hx + f * 2, hy + 0.15); ctx.stroke(); // œil fermé
  ctx.strokeStyle = shade(s.hair, -0.25); ctx.lineWidth = 0.32;
  ctx.beginPath(); ctx.moveTo(hx + f * 1, hy - 0.6); ctx.lineTo(hx + f * 2.1, hy - 0.5); ctx.stroke();
  ctx.strokeStyle = 'rgba(100,45,38,.75)'; ctx.lineWidth = 0.26;
  ctx.beginPath(); ctx.moveTo(hx + f * 1.5, hy + 1.95); ctx.lineTo(hx + f * 2.05, hy + 2.1); ctx.stroke(); // bouche entrouverte
  if (s.beard === 'full') { ctx.fillStyle = s.hair; ctx.beginPath(); ctx.moveTo(hx - f * 0.8, hy + 0.3); ctx.quadraticCurveTo(hx - f * 0.6, hy + 3.2, hx + f * 1.6, hy + 3.2); ctx.quadraticCurveTo(hx + f * 2.6, hy + 2.4, hx + f * 2.2, hy + 1.4); ctx.lineTo(hx + f * 1.2, hy + 1.4); ctx.fill(); }
  drawHairBack(ctx, s, hx, hy, sdir, f);
  drawHairFront(ctx, s, hx, hy, sdir, f, 0);
  if (s.hat === 'cap') {
    ctx.fillStyle = s.hatColor;
    ctx.beginPath(); ctx.ellipse(hx, hy - 1.3, 2.75, 2.25, 0, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(s.hatColor, -0.3); ctx.beginPath(); ctx.ellipse(hx + f * 2.8, hy - 1.25, 1.8, 0.45, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Bras qui tombe, main posée au sol près d'une bouteille vide couchée
  const sleeveCol = ['tshirt', 'tank'].includes(s.topType) ? s.skin : clothes;
  const elbow = { x: shoulder.x + f * 0.8, y: G - 4.3 }, hand = { x: cx + f * 0.2, y: G - 1.4 };
  taper(ctx, shoulder.x + f * 0.4, shoulder.y + 1.2, elbow.x, elbow.y, B.arm, B.arm * 0.85, clothes);
  taper(ctx, elbow.x, elbow.y, hand.x, hand.y, B.arm * 0.85, B.arm * 0.68, sleeveCol);
  ctx.fillStyle = s.skin; ctx.beginPath(); ctx.ellipse(hand.x, hand.y + 0.3, 0.7, 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(cx + f * 1.6, G - 0.7);
  ctx.scale(f, 1);
  const bg = ctx.createLinearGradient(0, -1.1, 0, 1.1);
  bg.addColorStop(0, '#4a8a4e'); bg.addColorStop(1, '#1e4a26');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(-0.5, -1.1, 3.4, 2.2, 0.8); ctx.fill();
  ctx.fillRect(2.8, -0.5, 1.8, 1);
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, -0.8, 2.4, 0.3);
  ctx.restore();

  // Bulles « z »
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.strokeStyle = 'rgba(40,25,60,.55)'; ctx.lineWidth = 0.35;
  for (let i = 0; i < 2; i++) {
    const life = ((t / 1800) + i * 0.5) % 1;
    ctx.globalAlpha = Math.sin(life * Math.PI) * 0.85;
    ctx.font = `700 ${3 + life * 2.4}px Inter, system-ui, sans-serif`;
    ctx.strokeText('z', hx + f * (2 + life * 4), hy - 3 - life * 8);
    ctx.fillText('z', hx + f * (2 + life * 4), hy - 3 - life * 8);
  }
  ctx.restore();
}

// ---------- Voiturette de golf ----------
/**
 * Voiturette de golf vue de dessus-avant (4 directions), avec ou sans conducteur.
 * (x, y) = coin haut-gauche de la tuile occupée.
 */
export function drawGolfCart(ctx, x, y, dir = 'down', t = 0, rider = null, moving = false) {
  const side = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const cx = x + 8, G = y + 15.4;
  const bump = moving ? Math.sin(t / 45) * 0.25 : 0;
  ctx.save();
  // Ombre
  const sh = ctx.createRadialGradient(cx, G, 0, cx, G, 12);
  sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(cx, G, side ? 12 : 9.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  const body = '#f2f0e8', trim = '#2e6a3a';
  const wheel = (wx, wy, w = 2.2, h = 2.2) => { ctx.fillStyle = '#1a1a1c'; ctx.beginPath(); ctx.ellipse(wx, wy, w, h, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.ellipse(wx, wy, w * 0.4, h * 0.4, 0, 0, Math.PI * 2); ctx.fill(); };
  const by = G - 2 + bump;
  if (side) {
    const f = side;
    wheel(cx - f * 7, G - 1.6); wheel(cx + f * 7, G - 1.6);
    // Châssis et capot
    const g = ctx.createLinearGradient(0, by - 7, 0, by);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d8d4c8');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(cx - f * 10, by - 1); ctx.lineTo(cx - f * 10, by - 5); ctx.lineTo(cx + f * 3, by - 5); ctx.quadraticCurveTo(cx + f * 9, by - 5.5, cx + f * 10.5, by - 2); ctx.lineTo(cx + f * 10.5, by - 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(Math.min(cx - f * 10, cx + f * 10.5), by - 2.6, 20.5, 1);
    // Montants et toit
    ctx.fillStyle = '#3a3a3e'; ctx.fillRect(cx - f * 7.5 - 0.4, by - 15, 0.8, 10); ctx.fillRect(cx + f * 3.5 - 0.4, by - 15, 0.8, 10);
    ctx.fillStyle = trim; ctx.beginPath(); ctx.roundRect(Math.min(cx - f * 9, cx + f * 5), by - 16.5, 14, 2, 0.8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(Math.min(cx - f * 9, cx + f * 5), by - 16.5, 14, 0.6);
    // Siège et conducteur
    ctx.fillStyle = '#2a2a2e'; ctx.fillRect(cx - f * 6.5 - 1.5, by - 9, 3, 4);
    if (rider) seatedRider(ctx, rider, cx - f * 3.5, by - 5, dir, t);
    // Volant et pare-brise
    ctx.strokeStyle = '#1a1a1c'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(cx + f * 1.5, by - 5); ctx.lineTo(cx + f * 2.5, by - 8); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + f * 2.6, by - 8.2, 0.4, 1.3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(200,230,250,.35)'; ctx.beginPath(); ctx.moveTo(cx + f * 3.5, by - 5); ctx.lineTo(cx + f * 3.5, by - 14); ctx.lineTo(cx + f * 4, by - 14); ctx.lineTo(cx + f * 4, by - 5); ctx.fill();
    ctx.fillStyle = '#f0e090'; ctx.beginPath(); ctx.arc(cx + f * 10, by - 3.6, 0.8, 0, Math.PI * 2); ctx.fill(); // phare
  } else {
    const back = dir === 'up';
    wheel(cx - 6.8, G - 1.4, 1.4, 2); wheel(cx + 6.8, G - 1.4, 1.4, 2);
    // Toit (dessiné derrière si de face)
    const roof = () => {
      ctx.fillStyle = '#3a3a3e'; ctx.fillRect(cx - 6.2, by - 15, 0.8, 9); ctx.fillRect(cx + 5.4, by - 15, 0.8, 9);
      ctx.fillStyle = trim; ctx.beginPath(); ctx.roundRect(cx - 7.5, by - 17, 15, 2.6, 1); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(cx - 7.5, by - 17, 15, 0.7);
    };
    roof();
    // Siège + conducteur
    ctx.fillStyle = '#2a2a2e'; ctx.beginPath(); ctx.roundRect(cx - 5, by - 10, 10, 4, 1); ctx.fill();
    if (rider) seatedRider(ctx, rider, cx, by - 5.5, dir, t);
    // Carrosserie avant / arrière
    const g = ctx.createLinearGradient(cx - 8, 0, cx + 8, 0);
    g.addColorStop(0, '#cfcbc0'); g.addColorStop(0.4, '#ffffff'); g.addColorStop(1, '#c8c4b8');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(cx - 7.8, by - 6, 15.6, 6, [1.5, 1.5, 2, 2]); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(cx - 7.8, by - 3, 15.6, 0.9);
    if (!back) {
      ctx.fillStyle = 'rgba(200,230,250,.3)'; ctx.fillRect(cx - 5.5, by - 13.5, 11, 6); // pare-brise
      ctx.fillStyle = '#f0e090'; ctx.beginPath(); ctx.arc(cx - 5.5, by - 4.5, 0.9, 0, Math.PI * 2); ctx.arc(cx + 5.5, by - 4.5, 0.9, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(cx - 4, by - 8, 8, 2.5); // sac de golf à l'arrière
      ctx.fillStyle = '#c0c4c8'; for (let i = 0; i < 3; i++) ctx.fillRect(cx - 2.5 + i * 2, by - 11, 0.6, 3);
      ctx.fillStyle = '#c0281e'; ctx.beginPath(); ctx.arc(cx - 5.5, by - 4.5, 0.8, 0, Math.PI * 2); ctx.arc(cx + 5.5, by - 4.5, 0.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/** Conducteur assis : on ne dessine que le haut du corps (le bas est caché par la caisse). */
function seatedRider(ctx, style, cx, seatY, dir, t) {
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - 12, seatY - 30, 24, 30); ctx.clip();
  // On décale le personnage vers le bas pour qu'il paraisse assis
  drawCharacter(ctx, cx - 8, seatY - 10.5, style, dir, 0, t);
  ctx.restore();
}
