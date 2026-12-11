// Famille d'une attaque (déduite de son nom, puis de son effet). Sert à la fois aux règles
// (bonus de météo) et au rendu (choix de la chorégraphie) : c'est donc une donnée du cœur.

import type { AttackData } from './data.ts';

export type AttackKind =
  | 'heal' | 'sleep' | 'poison' | 'ice' | 'fire' | 'wave' | 'bubbles' | 'citrus' | 'fog'
  | 'cork' | 'spin' | 'splash' | 'buff' | 'debuff' | 'slam';

// Ordre important : les règles les plus spécifiques d'abord.
const RULES: readonly (readonly [AttackKind, RegExp])[] = [
  ['heal', /soign|jouvence|régén|récup|réconfort/],
  ['sleep', /coma|sieste|dodo|sommeil|digesti|endor|berceuse/],
  ['poison', /gueule de bois|lendemain|dépôt|blette|poison|démon|tisane|camomille|infusion/],
  ['ice', /glac|givr|frapp|rocks|gel[ée ]|patinoire|cerveau gelé|frais|neige|banquise|piña|mojito|cryo/],
  ['fire', /feu|flamm|brûl|incandesc|tourbe|éventé|soleil|chaleur|piment|ardent|braise|tropical|fum[ée] de bois|enfer/],
  ['wave', /tsunami|vague|déluge|noyade|inond|raz|marée|torrent|cascade|océan/],
  ['bubbles', /bulle|mousse|pétill|gaz|pression|rot |rot$|champagne|fizz|geyser|effervesc|soda|perrier|tonic|prosecco/],
  ['citrus', /citron|zeste|orange|pamplemousse|agrume|lime|limonade|acid/],
  ['fog', /brouillard|fumée|vapeur|nuage|haleine|anis|louche|trouble|parfum|arôme|bouquet|précision adverse/],
  ['cork', /bouchon|pop|canon|tir |lancer|canette|projectile|sabr|capsule|décapsul/],
  ['spin', /tourbillon|shaker|mélange|secou|remu|tornade|virage|pilon|danse|toupie|cocktail/],
  ['splash', /jet|splash|giclé|gorgée|dose|verre|rasade|cul-sec|shot|versé|renvers|tache|asperg|baptême|punch|dilu/],
];

type Classifiable = Pick<AttackData, 'name' | 'effect' | 'category'>;

export function classifyAttack(attack: Classifiable): AttackKind {
  const txt = `${attack.name} ${attack.effect ?? ''}`.toLowerCase();
  const nameOnly = attack.name.toLowerCase();
  for (const [kind, re] of RULES) if (re.test(nameOnly)) return kind;
  if (attack.category === 'status') {
    if (/lanceur|du lanceur|soi|armure|↑|\+\d+\s*%/.test(txt) && !/adverse ↑/.test(txt)) return 'buff';
    for (const [kind, re] of RULES) if (re.test(txt)) return kind;
    return 'debuff';
  }
  for (const [kind, re] of RULES) if (re.test(txt)) return kind;
  return 'slam';
}
