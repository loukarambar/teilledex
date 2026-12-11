// Histoire principale (objectif du moment) et quêtes annexes.
// Une quête annexe : un PNJ la donne, le journal la suit, le même PNJ la valide et récompense.
import { DB } from './data.js';

const beaten = (st, id) => !!st.flags[`beaten_${id}`];
const owns = (st, speciesId) => [...st.team, ...st.box].some((c) => c.speciesId === speciesId);

export const QUESTS = {
  nettoyage_quai: {
    title: 'Nettoyage du quai',
    place: 'Quai des Chais',
    giver: 'Contremaître Raymond',
    desc: 'Battre les trois sbires de la Team Tisane qui squattent le Quai des Chais.',
    progress: (st) => `${['sbire_quai_1', 'sbire_quai_2', 'sbire_quai_3'].filter((id) => beaten(st, id)).length} / 3 sbires`,
    done: (st) => ['sbire_quai_1', 'sbire_quai_2', 'sbire_quai_3'].every((id) => beaten(st, id)),
    intro: [
      'Raymond : Quarante ans de quai, et voilà que des types en survêtement vert remplacent mes fûts par des sachets de tisane !',
      'Raymond : Débarrasse-moi de leurs trois sbires et je saurai te remercier.',
    ],
    remind: 'Raymond : Il en reste sur le quai. Un vers la tonnellerie, un dans la friche du canal, un devant la Distillerie.',
    thanks: ['Raymond : Le quai respire à nouveau ! Tiens, c\'est ce qu\'on garde pour les grandes occasions.'],
    after: 'Raymond : Merci encore. Maintenant, il faudrait que quelqu\'un s\'occupe de la Gourou...',
    reward: [{ item: 'hyper_caddie', qty: 2 }, { item: 'glace_pilee', qty: 2 }],
  },
  whisky_fernand: {
    title: 'La cuvée de Fernand',
    place: 'Quai des Chais',
    giver: 'Père Fernand',
    desc: 'Montrer à Père Fernand un Whisky écossais capturé (équipe ou cave). On en croise dans les friches et dans les fûts.',
    progress: (st) => (owns(st, 'B08') ? 'Whisky écossais capturé !' : 'Aucun Whisky écossais'),
    done: (st) => owns(st, 'B08'),
    intro: [
      'Père Fernand : Petit... avant de mourir, j\'aimerais revoir un vrai Whisky écossais. Un seul.',
      'Père Fernand : Les sbires ont vidé mon chai. Il paraît qu\'il en traîne encore dans les friches et les vieux fûts du quai.',
    ],
    remind: 'Père Fernand : Alors, ce whisky ? Je ne rajeunis pas, tu sais.',
    thanks: ['Père Fernand : Oh... cette robe ambrée, ce nez de tourbe... Merci, petit. Prends ça, je n\'en aurai plus besoin.'],
    after: 'Père Fernand : Je vais bien. Je vais même très bien. Je suis un peu ému.',
    reward: [{ item: 'chariot_dore', qty: 1 }, { item: 'angostura', qty: 2 }],
  },
  merci_distillateur: {
    title: 'Relancer le Vieil Alambic',
    place: 'Distillerie',
    giver: 'Maître distillateur',
    desc: 'Rapporter 1 Calvados et 2 Sucres de canne au maître distillateur pour relancer l\'alambic.',
    needs: [{ item: 'calvados', qty: 1 }, { item: 'sucre_de_canne', qty: 2 }],
    progress: (st) => `Calvados ${Math.min(1, st.items.calvados ?? 0)}/1 · Sucre de canne ${Math.min(2, st.items.sucre_de_canne ?? 0)}/2`,
    done: (st) => (st.items.calvados ?? 0) >= 1 && (st.items.sucre_de_canne ?? 0) >= 2,
    intro: [
      'Maître distillateur : Merci ! Grâce à toi, la Distillerie est libre. La Gourou a filé vers le Terroir Gascon.',
      'Maître distillateur : Mais elle a vidé l\'alambic. Pour le relancer, il me faut 1 Calvados et 2 Sucres de canne.',
      'Maître distillateur : Le registre de la salle est peut-être un indice... et la tonnellerie du quai vend du sucre, d\'une certaine façon.',
    ],
    remind: 'Maître distillateur : Il me faut toujours 1 Calvados et 2 Sucres de canne.',
    thanks: [
      'Maître distillateur : L\'alambic chante de nouveau ! Écoute-moi ce glouglou.',
      'Maître distillateur : Prends ce Shaker et ces paniers. Et méfie-toi : on dit que la banda du Terroir joue pour la Gourou.',
    ],
    after: 'Maître distillateur : Le Vieil Alambic te salue. Reviens quand la route du Terroir sera ouverte.',
    reward: [{ item: 'hyper_caddie', qty: 2 }, { item: 'panier', qty: 5 }, { item: 'eau_gazeuse_soin', qty: 3 }],
  },
  fete_bastide: {
    title: 'La fête de Saint-Floc',
    place: 'Bastide de Saint-Floc',
    giver: 'Monsieur le Maire',
    desc: 'Chasser la Gourou Camomille de la peña cachée dans la Forêt des Landes, pour que la fête de la Bastide reprenne.',
    progress: (st) => (beaten(st, 'gourou_pena') ? 'La peña est libérée !' : 'La Gourou tient toujours la peña'),
    done: (st) => beaten(st, 'gourou_pena'),
    intro: [
      'Le Maire : Une catastrophe, jeune homme ! La Team Tisane a vidé nos fûts d\'Armagnac et rempli la fontaine de tisane !',
      'Le Maire : Leur Gourou se cache dans une peña, quelque part au nord-ouest de la forêt. Chasse-la, et la fête reprendra !',
    ],
    remind: 'Le Maire : La peña est au nord-ouest de la Forêt des Landes, sous un gros rocher. Une flèche gravée dans un pin l\'indique.',
    thanks: ['Le Maire : La Gourou est partie ! Les bandas vont rejouer, les cloches vont sonner ! Prends ça, de la part de toute la Bastide.'],
    after: 'Le Maire : Gaston t\'attend aux Arènes pour le Béret d\'Or. Et ce soir, fête : de l\'eau pour ceux qui rentrent !',
    reward: [{ item: 'chariot_dore', qty: 2 }, { item: 'hyper_caddie', qty: 3 }],
  },
  garbure: {
    title: 'La garbure de Tante Fernande',
    place: 'Bastide de Saint-Floc',
    giver: 'Tante Fernande',
    desc: 'Rapporter 2 Fruits et 1 Crème à Tante Fernande pour la garbure de la fête.',
    needs: [{ item: 'fruits', qty: 2 }, { item: 'creme', qty: 1 }],
    progress: (st) => `Fruits ${Math.min(2, st.items.fruits ?? 0)}/2 · Crème ${Math.min(1, st.items.creme ?? 0)}/1`,
    done: (st) => (st.items.fruits ?? 0) >= 2 && (st.items.creme ?? 0) >= 1,
    intro: [
      'Tante Fernande : Pas de fête sans garbure ! Mais la Team Tisane a pillé mon garde-manger.',
      'Tante Fernande : Il me faudrait 2 Fruits et 1 Crème. Les bouteilles sauvages en laissent parfois tomber, paraît-il.',
    ],
    remind: 'Tante Fernande : Toujours 2 Fruits et 1 Crème, mon petit. La marmite attend.',
    thanks: ['Tante Fernande : Ah, ça sent déjà bon ! Tiens, pour la peine. Et reviens goûter ce soir.'],
    after: 'Tante Fernande : La garbure mijote. Trois jours, c\'est le minimum.',
    reward: [{ item: 'shaker_inox', qty: 1 }, { item: 'grand_verre_eau', qty: 3 }],
  },
};

/** État d'une quête : undefined (pas commencée), 'active' ou 'done'. */
export const questState = (st, id) => st.quests?.[id];

/** Objectif principal du moment, déduit de la progression. */
export function mainObjective(st) {
  if (!st.team.length) return { chapter: 'Prologue', text: 'Va voir le Professeur Alambic au Bourg-la-Soif pour choisir ta première bouteille.' };
  if (!beaten(st, 'chantal_caisse_rapide')) return { chapter: 'Chapitre 1 — Hyper Soif', text: 'Remplis le TeilleDex dans les rayons, puis bats Chantal à la caisse rapide du supermarché, au nord du Bourg.' };
  if (!beaten(st, 'sommelier_edouard')) return { chapter: 'Chapitre 2 — La Cave', text: 'Traverse la Route des Cuves et le Grand Vignoble jusqu\'à la Cave à vin, et bats le Sommelier Édouard.' };
  if (!beaten(st, 'dede_barman')) return { chapter: 'Chapitre 3 — Le Bar', text: 'Passe par le Quartier des Halles jusqu\'à la Ruelle des Noctambules. Bats l\'équipe de Dédé, puis Dédé lui-même.' };
  if (!beaten(st, 'gourou_camomille')) {
    const vannes = ['vanne_1', 'vanne_2', 'vanne_3'].filter((f) => st.flags[f]).length;
    if (!st.flags.visited_distillerie) return { chapter: 'Chapitre 4 — La Distillerie', text: 'La Team Tisane occupe la Distillerie. Sors de la Ruelle par l\'est, traverse le Quai des Chais jusqu\'à la Distillerie du Vieil Alambic.' };
    return { chapter: 'Chapitre 4 — La Distillerie', text: `Ouvre les trois vannes de vapeur (${vannes}/3) pour franchir les grilles, bats Sœur Verveine, puis la Gourou Camomille.` };
  }
  if (!st.flags.zone5_ouverte) return { chapter: 'Chapitre 5 — Le Terroir Gascon', text: 'La Gourou Camomille a fui vers le Terroir Gascon. Une banda bloque la route à l\'est du Quai des Chais : va parler à son chef.' };
  if (!st.flags.visited_bastide && !beaten(st, 'gourou_pena')) return { chapter: 'Chapitre 5 — Le Terroir Gascon', text: 'Traverse la Forêt des Landes vers l\'est jusqu\'à la Bastide de Saint-Floc. Mamie Lou soigne tes bouteilles à son airial.' };
  if (!beaten(st, 'gourou_pena')) return { chapter: 'Chapitre 5 — Le Terroir Gascon', text: 'La fête de la Bastide est annulée : la Gourou se cache dans une peña, au nord-ouest de la Forêt des Landes. Chasse-la !' };
  if (!beaten(st, 'champion_zone_5')) return { chapter: 'Chapitre 5 — Le Terroir Gascon', text: 'La fête reprend ! Aux Arènes de la Bastide, bats les deux écarteurs puis Gaston, Président des Fêtes, pour le Béret d\'Or.' };
  const C6 = 'Chapitre 6 — Le Conseil des 4 Grammes';
  if (!st.flags.visited_col) return { chapter: C6, text: 'Tu portes le Béret d\'Or ! La barrière à l\'est de la Bastide est levée : le Col des Quatre Vents mène au Palais du Conseil.' };
  if (!beaten(st, 'kevin_col')) return { chapter: C6, text: 'Monte le Col des Quatre Vents. Le refuge soigne tes bouteilles ; Kévin t\'attend au sommet pour un dernier duel.' };
  const left = ['conseil_4_grammes_1', 'conseil_4_grammes_2', 'conseil_4_grammes_3', 'conseil_4_grammes_4'].filter((id) => !beaten(st, id)).length;
  if (left) return { chapter: C6, text: `Au Palais, le Conseil prône l'excès : « boire toujours plus ». Prouve que le vrai art, c'est la modération. Il reste ${left} membre${left > 1 ? 's' : ''} à battre, dans l'ordre.` };
  return { chapter: 'Épilogue — Grand Maître de la Modération', text: 'Le Conseil des 4 Grammes est devenu le Conseil de la Modération. L\'aventure continue : revanches des champions et du Conseil (de plus en plus forts), la légende de la peña, les millésimes, les médailles et les mini-jeux.' };
}

/** Résumé des objets de récompense (pour les messages). */
export const rewardText = (r) => `${DB.items[r.item]?.name ?? r.item}${r.qty > 1 ? ` ×${r.qty}` : ''}`;
