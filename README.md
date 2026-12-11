# TeilleDex : données de base du jeu

Ces fichiers sont générés depuis le Google Sheets TeilleDex_v4 (source unique). Toute modification de contenu se fait dans le Sheets, puis on régénère les JSON. Le jeu est en 2D.

## Fichiers

| Fichier | Contenu |
|---|---|
| `config.json` | Taille d'équipe, starters, raretés (stats, capture, Shaker), formules de combat, capture et évolution |
| `profiles.json` | 5 profils, qui bat qui, matrice de multiplicateurs `multipliers[attaquant][défenseur]` |
| `statuses.json` | 5 statuts, effets chiffrés (`mechanics`) et objets remèdes |
| `items.json` | Caddies (capture), Shakers (évolution), objets de soin, 36 ingrédients |
| `bottles.json` | 20 bouteilles (créatures de base) |
| `cocktails.json` | 42 cocktails (évolutions et fusions) |
| `attacks.json` | 244 attaques, 4 par créature, sauf Kir Normand (C41) |
| `zones.json` | 5 zones dans l'ordre de progression, champion, récompense |
| `npcs.json` | Mentor, rival, champions, Team Tisane, Conseil des 4 Grammes |

## Conventions

- Toutes les références se font par ID : `B01` (bouteille), `C01` (cocktail), `B01-A1` (attaque), et des ids en `snake_case` pour profils, zones, raretés, objets, statuts, PNJ.
- Les stats sont déjà calculées depuis la rareté : `stats = {hp, atk, def, spd}`. Les taux de capture (`captureRates`) et de réussite au Shaker (`shakerSuccessRates`) sont aussi déjà résolus par objet, plafonnés à 100 %.
- Pourcentages en fractions (`0.85` = 85 %). `power` vaut `null` pour une attaque de statut.
- Un cocktail de stade 2 (`stage: 2`) évolue depuis un autre cocktail (`evolvesFromId`). Un cocktail de stade 1 évolue depuis sa bouteille. `fusionBottleId` indique une 2e bouteille nécessaire.
- Les effets des talents et des attaques sont en texte libre (`effect`). Ils sont à implémenter par code, ce sont des règles de jeu.
- `status` vaut `complete`, `incomplete` ou `tbd` pour repérer ce qui reste à définir.

## Formules (dans `config.json`)

- Dégâts : `power * (atk / def) / 2 * multiplicateurDeProfil` (reconstituée, à valider)
- Capture : `min(1, baseCaptureRate * caddie.captureMultiplier)`
- Évolution au Shaker : `min(1, shakerSuccessRate * shaker.successMultiplier)`

## Reste à définir dans le jeu

- Kir Normand (C41) : pas de talent ni d'attaques.
- Équipes du Barman, de Camomille, du champion de la zone 5, du Conseil des 4 Grammes et des sbires.
- Effet du Glaçon, lieux d'obtention des ingrédients.
- Système de niveaux, catégories physique et spéciale, combats doubles, monnaie, sauvegarde.
- Les remèdes des statuts Éventé, Cerveau Gelé et Langue Pâteuse sont des propositions à valider.

## Lancer le prototype

Le rendu est en HTML/JavaScript ; la logique de jeu est en TypeScript dans `core/`, compilée vers `build/core/`. Les JSON sont chargés par `fetch`, il faut donc un serveur local :

```bash
npm install
npm start          # compile core/ puis lance node serve.mjs
```

Autres commandes : `npm test` (tests du cœur, exécutés directement en TypeScript par Node), `npm run typecheck`, `npm run watch` (recompile à chaque modification de `core/`).

### Cœur logique (`core/`, TypeScript strict)

Aucune dépendance au DOM ni au canvas (pas de lib DOM dans `tsconfig.json`), zéro `any`, options strictes (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`…).

| Fichier | Rôle |
|---|---|
| `store.ts` | Store Zustand (version sans React) : sauvegarde, position du joueur, combat en cours, graine aléatoire. Le rendu lit l'état et envoie des actions |
| `battle/engine.ts` | Combat = machine à états finis pure (`choosingAction → presenting → …`). Une commande est résolue instantanément et produit une chronologie d'événements |
| `battle/view.ts` | `presented()` : PV, statut, niveau et bouteilles à afficher à l'instant T de la chronologie |
| `battle/types.ts` | Unions discriminées : phases, événements, commandes, erreurs |
| `exploration/grid.ts` | Déplacement sur grille : collisions, diagonales sans coin coupé, glissement le long des murs, interpolation des pas |
| `rules.ts`, `creature.ts`, `attackKind.ts` | Formules (dégâts, capture, fuite, statuts), expérience et niveaux, famille des attaques |
| `data.ts` | Types des données du Sheets et validation des JSON au chargement (`asGameData`) |
| `rng.ts` | Aléatoire déterministe : même graine + mêmes commandes = même combat |

**Anti-désynchronisation** : la vérité (PV, K.O., expérience) est calculée d'un coup ; la scène de combat (`src/battle.js`) rejoue les événements un par un, chacun avec son animation, et appelle `advanceBattle()` à la fin. L'écran n'affiche que les valeurs « présentées », jamais un résultat en avance sur son animation, et aucune commande n'est acceptée pendant la chronologie.

**Reste en JavaScript hérité** : les menus, PNJ et dialogues de `world.js` / `menus.js` modifient encore la sauvegarde en place (`game.state` renvoie la sauvegarde du store). Le combat et le déplacement passent entièrement par le cœur.

Puis ouvrir http://localhost:8000. Contrôles : flèches/ZQSD, Entrée/Espace pour valider, Échap/X pour le menu ou retour.

### Structure du code (`src/`)

| Fichier | Rôle |
|---|---|
| `main.js` | Boucle de jeu, écran titre, passage carte ↔ combat |
| `data.js` | Chargement des JSON et index par ID (`DB`) |
| `state.js` | État de partie et sauvegarde (localStorage) |
| `creature.js` | Instances de bouteilles/cocktails (PV, PP, statut) |
| `maps.js` | Cartes en tuiles et rendu |
| `world.js` | Exploration, PNJ, dialogues, rencontres, menu |
| `battle.js` | Combat : dégâts, profils, statuts, capture, fuite |
| `audio.js` | Musiques en boucle avec fondu (`Home music.mp3` en exploration, `fight music.mp3` en combat) |
| `sprites.js` | Bouteilles (silhouette par famille, style par bouteille) et cocktails (verre, couleur, garniture) dessinés en vectoriel |
| `icons.js` | Icônes Lucide (`assets/icons/`, licence ISC) dans les menus |
| `menus.js` | Écrans plein écran : Sac (5 onglets), TeilleDex, Équipe (résumé, réordonner), Cave |
| `fx.js` | Animations d'attaques : 15 types (impact, éclaboussure, bulles, feu, glace…) choisis selon le nom et l'effet de l'attaque |
| `characters.js` | Joueur et PNJ dessinés en vectoriel, 4 directions, marche animée |
| `wildlife.js` | Bouteilles sauvages visibles (routines, interactions), compagnon qui suit le joueur, indices des cachettes |
| `quests.js` | Objectif principal (chapitre en cours, déduit de la progression) et quêtes annexes données par les PNJ |
| `evolution.js` | Scène d'évolution plein écran (réaction au Shaker, silhouettes qui alternent, éclair, révélation ou ratage) |
| `weather.js` | Météo par région : bulletins, effets sur les apparitions et les combats, pluie / neige / brume / orage, glace sur l'eau |
| `ui.js` / `input.js` | Boîtes de texte, menus, clavier |
| `sfx.js` | Bruitages synthétisés en Web Audio (aucun fichier son) : interface, pas, combat, capture, médailles ; touche **M** pour couper le son |
| `goals.js` | Statistiques, séries de captures, bouteilles millésimées, défis du jour et médailles à paliers |
| `daylight.js` | Cycle jour / nuit (10 min de jeu), lucioles, pollen, poussière, bouffées sous les pas |
| `spritecache.js` | Atlas de sprites : bouteilles et cocktails rastérisés une fois à la résolution de l'écran (pages 2048 px), puis un seul `drawImage` par frame |
| `glassfx.js` | Filtre WebGL des combats : réfraction du décor à travers le verre, reflets, liquide qui ondule et s'agite aux coups, caustiques, bulles, givre (repli automatique sans WebGL) |

### Rendu et performances

- Boucle à pas fixe : logique à 120 pas/s, rendu une fois par image (`main.js`).
- Préchargement avant chaque combat : sprites des deux camps rastérisés et envoyés au GPU pendant la transition.
- Particules recyclées (pool) et formes à dégradé pré-rendues ; ambiance par profil en combat (bulles, givre, fumée de tourbe, brume anisée, gouttes).
- Culling : tuiles, maisons, arbres, PNJ, objets et bouteilles sauvages hors champ ne sont pas dessinés.
- Compteur d'images : ouvrir le jeu avec `?fps`.

### Déjà jouable

- **Zone 4 – Quai des Chais** (60×40, à l'est de la Ruelle, ouvert après Dédé) : boulevard, entrepôts, tonnellerie, canal qui gèle, friches (bouteilles du zone `distillerie` : B02, B03, B08), Cantinière (soin), Marchande de glaçons, 3 sbires, le tonnelier Marcel, et le **2e duel contre Kévin**, qui a fait évoluer son équipe (Cidre Corsé + le cocktail de son starter). La route du Terroir Gascon, à l'est, est bloquée par une banda (zone 5 à venir).
- **Zone 4 – Distillerie du Vieil Alambic** : donjon sombre avec une **énigme des trois vannes de vapeur**. Chaque vanne ouvre une grille : celle de l'aile ouest ouvre le hall, celle de la salle centrale ouvre l'aile est, et celle de l'aile est ouvre la salle des alambics. On y affronte 2 sbires et Sœur Verveine (bras droit, obligatoire), puis la **Gourou Camomille**, avec Penicillin en boisson signature. Récompenses : badge Alambic, Shaker du Barman, Chariot Doré. La Gourou s'enfuit vers le Terroir Gascon et le maître distillateur est libéré.
- **Journal** (menu) : chapitre en cours et objectif (qui suit la progression : vannes ouvertes, etc.), badges, TeilleDex, curiosités, quêtes annexes avec leur avancement.
- **Quêtes annexes** : « Nettoyage du quai » (battre les 3 sbires du quai), « La cuvée de Fernand » (montrer un Whisky écossais capturé), « Relancer le Vieil Alambic » (apporter 1 Calvados et 2 Sucres de canne après la Gourou).
- **Navette de nuit** : après un soin, voyage direct vers un autre soigneur déjà visité.
- **Revanches** : un dresseur battu accepte un nouveau duel 10 minutes de jeu plus tard, avec 4 niveaux de plus. Il donne un ingrédient en prime, et c'est utile pour gagner de l'expérience.
- **Combats plus lisibles** : au choix d'une attaque, l'efficacité prévue s'affiche (super efficace ▲ / peu efficace ▼ / normale) avec le bonus ou malus de la météo. Maintenir Entrée accélère les animations (×2,5).

- **Zone 1** : Bourg-la-Soif avec le Professeur Alambic (choix du starter, Paniers et Shaker donnés selon `npcs.json`) et la Patronne du Comptoir (soin + sauvegarde). Le terrain vague au nord du bourg a des rencontres.
- **Hyper Soif** (supermarché de Chantal) : rayons étiquetés, allées = zones de capture, congélateurs, bacs promo, rangée de caisses. Chantal tient la caisse centrale qui mène à la sortie nord (badge Ticket de Caisse, Super Caddie).
- **Route des Cuves** (48 colonnes) : chemin fleuri au centre, **usine désaffectée** (urbex) et **parking abandonné** à l'ouest, **bar abandonné « Le Dernier Verre »** et **camp des vaincus** à l'est, avec des dresseurs K.O. partout.
- **Zone 2 – Cave à vin** : cave sombre éclairée aux bougies, casiers à bouteilles, Caviste (soin) et Sommelier Édouard (badge Tire-Bouchon, Shaker inox).
- **Zone 3 – Ruelle des Noctambules** (derrière la Cave, porte ouverte après Édouard) : rue de nuit éclairée aux lampadaires et néons, terrasses (rencontres des bouteilles du Bar), Pharmacienne de garde (soin), Épicier de nuit (1 Panier → 2 ingrédients), 2 sbires de la Team Tisane qui rendent des ingrédients confisqués. Sortie est barrée (future Distillerie).
- **Zone 3 – Bar de Dédé** : piste de danse lumineuse, projecteurs, platines, juke-box, flipper. Dédé ne se bat qu'après sa serveuse, son videur et son DJ ; on lui parle par-dessus le comptoir. Récompenses : badge Sous-Bock, Hyper Caddie, déblocage de la fusion.
- **Dresseurs** : ils te repèrent dans leur champ de vision (« ! ») et te défient ; récompenses en ingrédients.
- **Rival Kévin Sans-Glaçon** : premier duel à l'entrée du parking, avec le starter qui contre le tien (`starterCounter`).
- **Niveaux et expérience** (niveaux 1 à 50) : les stats du Sheets sont celles du niveau 25 ; elles valent ×0,43 au niveau 5 et ×1,71 au niveau 50 (`(niveau + 10) / 35`).
  - Gagner un combat ou capturer donne de l'expérience : pleine pour les bouteilles qui ont combattu, 30 % pour le reste de l'équipe debout. Les dresseurs rapportent ×1,5, et les raretés plus hautes rapportent plus.
  - Niveaux des bouteilles sauvages par carte : Bourg 2-3, Supermarché 3-6, Route 5-9, Cave 8-12, Vignoble 10-14, Halles 13-17, Ruelle 15-19, Bar 17-21, Cave oubliée 20-26. Les dresseurs ont le haut de la fourchette, les champions +2 (boisson signature +3).
  - Le starter commence au niveau 5. Les bouteilles des anciennes sauvegardes reçoivent un niveau selon les badges (6 + 4 par badge).
- **Évolution** : il faut un niveau minimum en plus du Shaker et des ingrédients.
  - Niveau requis selon la rareté de la bouteille d'origine : commune 12, peu commune 15, rare 18, épique 22, légendaire 26 ; +8 pour un cocktail de 2e stade.
  - Après un combat, si une bouteille vient d'atteindre ce niveau et que tout est prêt, le jeu propose l'évolution tout de suite. Sinon, il indique ce qui manque.
  - Scène d'évolution : la bouteille réagit au Shaker, sa silhouette alterne de plus en plus vite avec celle du cocktail, puis éclair et révélation. En cas de ratage, le mélange déborde. Échap pendant la transformation l'interrompt sans rien consommer.
  - Résumé (Équipe) : niveau, barre d'XP et prochaines évolutions avec leur niveau.
- **Shaker** (Équipe > Shaker) : évolution en cocktail avec les ingrédients du sac ; fusion avec une 2e bouteille (équipe ou cave) après Dédé. Les bouteilles sauvages vaincues lâchent un ingrédient 1 fois sur 3 environ.
- **Grand Vignoble** (72×64, entre la Route des Cuves et la Cave) : route en lacets, rivière et ponts, parcelles de vignes et champ de tournesols (rencontres), Domaine du Bon Repos (soin), chapelle, Golf du Château avec le jardinier qui prête une **voiturette**, 4 dresseurs.
- **Quartier des Halles** (64×48, entre la Cave et la Ruelle) : rues, trottoirs, Parc des Platanes, Halles et étals, Place du Kiosque, jardins ouvriers, 3 dresseurs.
- **Voiturette de golf** : clé donnée au golf ; Menu > Voiturette pour rouler plus de deux fois plus vite en extérieur.
- **Carte** (menu) : mini-carte de la région avec ta position, les sorties, les soins et les arènes, plus l'itinéraire complet du monde.
- **Rencontres visibles** (plus de combats aléatoires) : les bouteilles sauvages se promènent sur leur terrain (herbes hautes, rayons, casiers, terrasses…). Chaque zone garde sa liste de base (`zones.json`), plus des bouteilles bonus 3 fois plus rares (`POOLS` dans `src/maps.js`).
  - **Routines** : elles flânent, font la sieste (« z »), trinquent à deux (« tchin » scintillant, cœur entre deux bouteilles de la même espèce) ou se courent après quand le profil de l'une bat celui de l'autre.
  - **Caractères** : les téméraires (surtout Sec & Frappe et Fût & Tourbe) te repèrent (« ! ») et te chargent ; les timides s'enfuient. Tu peux approcher à pas de loup une bouteille endormie : elle commence le combat en Coma Digestif.
  - Le contact déclenche le combat. En voiturette, le moteur les fait fuir : pas de combat. La zone se repeuple peu à peu hors de ta vue.
- **Compagnon** : la 1re bouteille de l'équipe te suit pas à pas.
  - Elle **flaire** les objets cachés, les curiosités et les cachettes habitées dans un rayon de 4 cases (« ? » et un petit message), puis désigne l'endroit quand tu es tout près.
  - Elle **alerte** quand un dresseur guette dans le coin ou qu'une bouteille sauvage charge.
  - Elle **réagit** à la météo (grelotte au gel, s'abrite de la pluie, sursaute à l'orage) et à l'eau.
  - Parle-lui (Entrée face à elle) pour qu'elle t'indique la direction de la trouvaille la plus proche et combien il en reste sur la carte. K.O., elle se traîne et ne flaire plus rien.
- **Météo dynamique** (Bourg, Route, Vignoble, Halles, Ruelle) : un bulletin par région toutes les 2 min 30 de jeu, selon son climat (le Vignoble gèle souvent, la Ruelle est pluvieuse). Pastille en haut à droite. Pour tester : `?meteo=gel` (ou pluie, orage, brouillard, canicule, clair).

  | Météo | Apparitions | Combats | Monde |
  |---|---|---|---|
  | Clair | Terroir & Raisin ×1,25 | agrumes ×1,15, feu ×1,1 | — |
  | Canicule | Bulles ×1,6, Sucre & Anis ×1,5, Fût ×0,6 | feu ×1,3, glace ×0,75 | siestes ×2 |
  | Pluie | Bulles ×1,8, Terroir ×1,3 | vague ×1,3, éclaboussure ×1,2, feu ×0,7 | plus de bouteilles dehors |
  | Orage | Sec & Frappe ×1,6, Bulles ×1,3 | bulles ×1,25, vague ×1,2, bouchon ×1,15 | les bouteilles chargent de plus loin, éclairs |
  | Brouillard | Sucre & Anis ×2, Fût ×1,3 ; un pastis légendaire rôderait… | brume ×1,35 | les dresseurs voient 2 fois moins loin |
  | Gel | Sec & Frappe ×2, + Vodka et Get 27 | glace ×1,35, feu ×0,85 | **l'eau gèle** : rivières et lacs se traversent à pied |
- **Lac du Moulin** (Vignoble, sud-ouest) : quand il gèle, on rejoint l'îlot à pied. Une trappe y mène à la **Cave oubliée**. La glace tient tant que tu es sur le lac.
- **Cave oubliée** : cave sombre où toutes les bouteilles sauvages ont vieilli 8 à 37 ans. Elle contient 4 cachettes (dont un grand foudre), une curiosité et deux objets.
- **Cachettes** (Entrée face au décor) : des bouteilles se planquent dans les fûts de chêne (Cave, Domaine du Bon Repos, Cave oubliée), derrière le comptoir de Dédé, dans les caisses de consigne de la Ruelle, les carcasses du parking et sous un étal des Halles.
  - Un filet de bulles ou de poussière trahit une cachette habitée.
  - Les bouteilles des fûts sont **vieillies** : stats +1 % par année (jusqu'à +30 %), et elles lâchent toujours un ingrédient.
  - Une cachette vidée se repeuple après 4 minutes de jeu.
- **Dresseurs K.O.** : 11 personnages nommés, chacun avec 3 conversations qui changent à chaque visite ; certains donnent un objet.
- **Curiosités** : 20 easter eggs cachés (Entrée face à une mare, une épave, un tag, un tonneau…), notés dans le Carnet des curiosités (Sac > Objets clés).
- **Objets perdus** : 13 paniers et objets au sol, posés en évidence ou cachés (petit scintillement). Données dans `EXTRAS` en bas de `src/maps.js`.
- **Champions** : 1 à 3 boissons au hasard ; les renforts viennent de leur zone (hors légendaires) et la boisson signature passe en dernier.
- Kir Normand (C41) : pas de talent ni d'attaques.
- Équipes du Barman, de Camomille, du champion de la zone 5, du Conseil des 4 Grammes et des sbires.
- Effet du Glaçon, lieux d'obtention des ingrédients.
- Système de niveaux, catégories physique et spéciale, combats doubles, monnaie, sauvegarde.
- Les remèdes des statuts Éventé, Cerveau Gelé et Langue Pâteuse sont des propositions à valider.

### Introduction (`src/intro.js`)

- **Au lancement** : écran « Appuie sur une touche » (qui active le son), puis une cinématique d'environ 12 secondes : logo de Comptoir Studio, étoile filante au-dessus du Bourg, duel entre Jône et le Cognac sur un comptoir qui défile, éclair, puis le titre qui tombe et rebondit au-dessus d'une parade de bouteilles. Entrée passe la cinématique ; `?nointro` la saute. Musique : « Bouteille en l'air » (`assets/music/bouteille-en-l-air.mp3`), lancée avec l'intro et arrêtée en fondu quand on la quitte pour l'écran titre.
- **Nouvelle partie** : le Professeur Alambic se présente, montre une bouteille, demande le prénom du joueur (tapé au clavier, confirmé par Oui / Non), présente Kévin le rival, puis le joueur rétrécit dans un éclair blanc et l'aventure commence. Le prénom apparaît sur l'écran titre et dans les dialogues du Professeur.

### Prise en main et envie de revenir

- **Guide d'objectif** (`src/guide.js`) : en bas de l'écran, la prochaine étape de l'histoire en une phrase, et une flèche dorée qui montre où aller. Elle traverse les cartes : si la destination est ailleurs, elle indique la sortie qui y mène (« par Hyper Soif »).
- **Cadeau du jour** (`src/login.js`) : un cadeau à chaque connexion, de plus en plus beau sur 7 jours d'affilée (Chariot doré le 7e jour). Manquer un jour fait repartir au jour 1.
- **Combats plus simples** : le curseur se place sur l'attaque conseillée (★, la plus forte en moyenne, sans temps de recharge) ; quand une bouteille sauvage est affaiblie et qu'il reste des paniers, le curseur se place sur Sac avec le conseil « lance un panier ».

### Contre la lassitude

- **Événements en direct** (`src/events.js`) : toutes les 2 à 4 minutes d'exploration, un événement de 1 à 2,5 minutes démarre, avec un bandeau et un compte à rebours :
  - **Heure dorée** : millésimes 4 fois plus fréquents ;
  - **Ruée sauvage** : deux fois plus de bouteilles sauvages, chacune laisse un ingrédient ;
  - **Pluie de paniers** : 7 objets tombent autour du joueur, à ramasser avant la fin ;
  - **Chasse au trésor** : un trésor caché (Chariot doré, Shaker…), une flèche verte le montre ;
  - **Bouteille errante** : une bouteille rare (Armagnac, Bourbon, Whisky…) rôde sur la carte, la flèche verte la suit.
- **Combats accélérés** : **F** passe les combats en vitesse ×2 (choix mémorisé), pour enchaîner sans attendre.
- **Gains hors connexion** : pendant l'absence (jusqu'à 12 h), la cave produit des ingrédients et des paniers, selon le nombre de bouteilles rangées. La partie est aussi enregistrée en quittant la page.

### Mini-jeux (`src/minigames.js`)

Menu > **Mini-jeux**, ou en parlant à Lucas (Bourg), Josiane (Bar de Dédé) et au Forain (place de la Bastide). On y joue avec de l'eau, des verres et des bouteilles vides, jamais en buvant.

| Jeu | Principe |
|---|---|
| Bottle flip | Maintenir puis lâcher : la bouteille d'eau doit retomber debout (jackpot sur le bouchon). Un tiers d'eau, c'est l'idéal. Séries multiplicatrices. |
| La glissade du comptoir | Jauge qui monte et descend : faire glisser le verre jusqu'au client, en évitant les taches collantes et le bout du comptoir. |
| Verser au trait | Pousse-café de sirops : verser chaque couche pile sur son trait, avec un débit qui accélère. |
| Chamboule-tout | Viser en largeur puis en hauteur, trois balles pour faire tomber la pyramide de canettes. |
| Lancer d'anneaux | Choisir la colonne puis doser la distance ; les goulots du fond rapportent le plus. |
| Shaker en rythme | Jeu de rythme à quatre flèches, avec combos. |
| Mémoire du barman | Retenir une recette (citron, menthe, sucre, glaçon) qui s'allonge à chaque tour. |
| Tir aux bouchons | Stand de tir : viser les sachets de la Team Tisane, épargner les bouteilles. |
| Pyramide de verres | Empiler les verres : ce qui dépasse tombe, la pose parfaite garde toute la largeur. |

Chaque jeu a trois paliers (bronze, argent, or) récompensés la première fois, une prime d'un ingrédient par jour, un record, un défi du jour « Jouer 3 parties de mini-jeux » et deux médailles (« Roi de la fête foraine », « Pouce d'or »).

### Chapitre 5 — Le Terroir Gascon (`src/gascogne.js`)

Le monde s'agrandit de quatre lieux à l'est du Quai des Chais (environ 5 400 cases de plus) :

- **Route de la banda** : après la défaite de la Gourou à la Distillerie, le chef de la banda accepte un duel et libère la route.
- **Forêt des Landes** (72 × 58) : pins à perte de vue, fougères (rencontres), lagune qui gèle, airial de Mamie Lou (soins, boutique), palombière, feu de camp. Dresseurs : Kévin (3e duel), chasseur, gemmeur, randonneuse, bandas, sbires de la Team Tisane.
- **Peña secrète** (sous un rocher au nord-ouest de la forêt) : repaire de la Gourou Camomille et de Sœur Verveine. Une fois libérée, **Jône**, la bouteille légendaire, attend derrière le comptoir (niveau 42, un seul combat).
- **Bastide de Saint-Floc** (58 × 44) : place à arcades, fontaine, marché, église, fronton de pelote, vignes du Floc. Quêtes « La fête de Saint-Floc » (le Maire) et « La garbure de Tante Fernande ».
- **Arènes de Saint-Floc** : deux écarteurs de course landaise, puis **Gaston, Président des Fêtes**, cinquième champion. Il donne le **Béret d'Or**.
- Ensuite, la route du Conseil des 4 Grammes est annoncée mais fermée (chapitre 6).

### Vue 3D

Le jeu s'affiche en 3D par défaut (three.js). **V** bascule entre 3D et 2D (choix mémorisé), `?2d` force la 2D. La logique du jeu est la même dans les deux vues : seule l'image change, et l'interface (dialogues, menus, barres de PV, effets d'attaque) reste dessinée en 2D par-dessus.

- **Modèles Blender** : `tools/blender/build_models.py` génère `assets/models/props.glb` (arbres, clôtures, lanternes, bancs, tonneaux, rayons, voitures, étals, vigne, pièces des personnages…). Pour les régénérer :
  `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/build_models.py -- assets/models/props.glb`
- **Exploration** (`src/world3d.js`) : le sol reprend le dessin 2D de la carte ; murs, arbres, maisons (toit à deux pans, fenêtres allumées la nuit) et décors sont en volume. Ombres portées, jour et nuit par l'éclairage, lanternes et bougies qui éclairent, lampe autour du joueur dans le noir, eau qui gèle.
- **Personnages** (`tools/blender/characters.py` + `src/models3d.js`) : pièces lissées modélisées dans Blender (torse avec épaules, cou, mains, chaussures, visage avec yeux, iris, sourcils, nez, bouche et oreilles), assemblées selon le style 2D de chacun : 7 coiffures, casquette ou béret, barbe, bouc ou moustache, lunettes ou lunettes noires, veste ouverte, gilet, blouse longue, jupe, tablier, cravate, nœud papillon, badge, sac à dos, objet tenu (verre, shaker, fiole, plateau, tastevin). Animés : marche avec balancement des bras, respiration, regard qui se promène, clignement des yeux.
- **Bouteilles et cocktails** : tournés en 3D à partir des profils des sprites, en verre translucide avec leur liquide, leurs étiquettes et leur bouchon ; verres à pied, glaçons et garnitures pour les cocktails.
- **Rendu** (`src/fx3d.js`) : reflets d'environnement (verre, métal, vernis), occlusion ambiante (ombres de contact au pied des murs, arbres et personnages), halo autour des lanternes, bougies et néons, anticrénelage, brume de profondeur, relief du sol, vent dans les arbres, la vigne et les hautes herbes, forêt qui continue au-delà des cartes en plein air. La qualité baisse toute seule si l'ordinateur peine (d'abord l'occlusion, puis la définition) ; `?simple` coupe les effets.
- **Combats** (`src/battle3d.js`) : arène en volume selon le lieu (plein air, supermarché, cave, ruelle, boîte de nuit), socles, bouteilles qui bougent, clignotent, gèlent ou tombent K.O. avec l'attaque.

### Réglage de la difficulté (`tools/sim/playthrough.mjs`, `src/levels.js`)

Une partie test automatique traverse tout le jeu avec le vrai moteur de combat : un joueur virtuel part de sa bouteille de départ au niveau 5, affronte les bouteilles sauvages et les dresseurs de chaque carte, capture les nouvelles espèces, se soigne aux comptoirs quand son équipe est à bout et réessaie après une défaite. Trois styles : `rapide` (2 combats sauvages par carte), `normal` (5), `farmeur` (10).

```
node tools/sim/playthrough.mjs 200 normal
```

Réglages issus de la simulation :
- une seule formule de stats par niveau (celle du cœur) : avant, une bouteille créée à un niveau et une bouteille montée à ce niveau n'avaient pas les mêmes stats (jusqu'à 20 % d'écart en fin de jeu) ; les sauvegardes existantes sont recalculées au chargement ;
- expérience +25 % ; début de jeu adouci (supermarché niveaux 2 à 5, Route des Cuves 4 à 8, Chantal un cran plus bas) ;
- équipes de champions de taille fixe (2, 3, 3, 4, 4 bouteilles) au lieu d'un tirage de 1 à 3 ;
- Conseil rééquilibré pour une difficulté croissante (Madame Anisette sans cocktails légendaires, bonus de stats `boost` pour les deux derniers membres, au-delà du niveau maximum 50) ;
- revanches plafonnées au niveau 50, puis bonus de puissance affiché (« niveau 50, puissance +20 % »).

Résultat pour un joueur `normal` (200 parties, victoire au premier essai) : Chantal 82 %, Édouard 70 %, Dédé 76 %, Gourou 79 %, Gaston 89 %, Baronne Bulles 92 %, Commandeur Tourbe 80 %, Madame Anisette 76 %, Président 59 %. La simulation n'utilise ni évolutions, ni millésimes, ni objets de soin : un vrai joueur est un peu plus fort.

### Chapitre 6 — Le Conseil des 4 Grammes (`src/conseil.js`, `src/ending.js`)

Le Conseil prône l'excès (« boire toujours plus ») ; le joueur prouve que le vrai art du comptoir, c'est la modération.

- **Accès** : la barrière à l'est de la Bastide s'ouvre avec le Béret d'Or (aussi pour les parties où Gaston est déjà battu).
- **Col des Quatre Vents** (64 × 44) : sentier de montagne en lacets, alpages (rencontres, niveaux 32 à 36), lac qui gèle, refuge (soins et boutique), quatre dresseurs aguerris, un tonneau à fouiller, et **le dernier duel contre Kévin** (5 bouteilles).
- **Palais du Conseil** : hall avec soins et boutique, puis quatre salles dans l'ordre, chacune fermée par une grille dorée qui s'ouvre après la victoire précédente :
  1. **Baronne Bulles** (bulles) ;
  2. **Commandeur Tourbe** (fûts et whiskies) ;
  3. **Madame Anisette** (anis) ;
  4. **Président Grand Cru** (terroir, avec le Cognac Louis XIII légendaire), niveaux 41 à 49.
- **Fin** : le **Temple de la Modération** présente le joueur et son équipe, puis un générique se termine par le message de modération (dont « on ne conduit jamais après avoir bu »). Retour au Palais ensuite : le Conseil devient le Conseil de la Modération, ses membres acceptent des revanches (comme les champions), et le guide propose les revanches. L'équipe victorieuse est enregistrée (`hallOfFame` dans la sauvegarde).

### Jouer partout, confort

- **Manette** (API Gamepad, disposition standard) : croix ou stick gauche pour bouger, A valider, B / Start retour et menu, Y combats ×2, Select couper les musiques. Se branche à tout moment.
- **Écran tactile** : une croix directionnelle et des boutons A, B, ×2 et Son apparaissent sous le jeu sur téléphone et tablette (`index.html`, attribut `data-key`).
- **Menu > Réglages** : musiques, tout le son, vue 2D / 3D, combats accélérés. Utilisable à la manette et au doigt, tout est mémorisé.
- **Menu > Commandes** : tableau des commandes au clavier, à la manette et au tactile.
- **Joueur jamais caché en 3D** : le décor (arbres, murs, maisons, meubles) qui se trouve entre la caméra et le joueur s'efface dans un cercle au bord tramé (`addOcclusion` dans `src/fx3d.js`). Les ombres restent.
- **Annonces groupées** : quand plus de deux récompenses arrivent d'un coup, une seule annonce les résume.

### Après le Béret d'Or

- **Revanches des champions** : Chantal, Édouard, Dédé et Gaston proposent une revanche avec une équipe de 3 bouteilles au niveau 40, puis +5 à chaque victoire (jusqu'à 90). Récompense : 2 Hyper caddies et 1 Chariot doré, plus un Shaker de barman toutes les 3 victoires. Une revanche par champion toutes les 10 minutes de jeu. Le guide d'objectif indique le champion le moins défié.

### Sécurité de la partie

- **Nouvelle partie** : si une partie existe, le jeu demande confirmation (« Non, garder ma partie » est sélectionné par défaut). En cas de « Oui », l'ancienne partie est mise de côté : l'écran titre propose alors « Partie précédente » pour la récupérer (échange entre les deux parties, rien n'est perdu). Seule la partie mise de côté la plus récente est conservée.
- **Erreurs** : une erreur dans une scène ne fige plus le jeu. Elle est notée dans la console, la partie est sauvegardée, l'écran fautif (menu, carte…) est refermé et un message discret s'affiche. Une scène qui échoue en boucle (combat, intro) renvoie à la carte ou à l'écran titre.

### Comptes de test

- `http://localhost:8000/?complet` : compte complet. Les 62 bouteilles et cocktails au niveau 50 (6 en équipe, le reste à la Cave), TeilleDex rempli, objets en quantité, chapitres 1 à 3 terminés (3 badges, Fusion débloquée). La suite reprend au Quai des Chais. Appliqué une seule fois par sauvegarde, sans retirer les bouteilles déjà possédées.
- `http://localhost:8000/?donner=B01,C05` : ajoute ces bouteilles au niveau 30.

### Ce qui donne envie de rejouer

- **Son** : tous les bruitages sont synthétisés (menus, pas dans l'herbe, coups, capture, montée de niveau, jingles de victoire et de médaille). **M** coupe ou remet tout le son (bruitages et musiques), **N** coupe ou remet seulement les musiques ; les deux réglages sont aussi dans Menu > **Son**, et sont mémorisés.
- **Dialogues** : texte qui s'écrit lettre à lettre ; une première pression l'affiche en entier, la seconde passe à la suite.
- **Jour et nuit** : une journée dure 10 minutes de jeu en plein air (matin, midi, crépuscule, nuit, aube). La nuit, halo de lanterne, lucioles, et les millésimes sont 1,5 fois plus fréquents.
- **Bouteilles millésimées ★** : variante rare et dorée (1 chance sur 40), stats +12 %, annoncée par un scintillement sur la carte. Marquées ★ dans l'équipe, la Cave et le TeilleDex.
- **Séries** : vaincre ou capturer la même espèce à la suite allonge la série (pastille en bas à gauche). Chaque cran augmente les chances de millésime (jusqu'à 20 %) et d'ingrédient (jusqu'à 75 %). Fuir, perdre ou changer d'espèce la casse.
- **Défis du jour** : 3 défis tirés selon la date, chacun avec sa récompense ; les 3 réussis donnent un Hyper caddie, et un Chariot doré tous les 3 jours d'affilée.
- **Médailles** : 11 médailles à paliers (Bronze à Diamant, 43 paliers) pour la collection, les combats, les évolutions, l'exploration, les séries… Chaque palier donne des objets.
- **Journal** (4 onglets) : Histoire et carnet de route (statistiques), Quêtes, Défis du jour, Médailles.
- **Combats** : entrée en scène animée, dégâts qui s'affichent en chiffres, « Super efficace ! », « Raté ! », XP et niveaux gagnés.
- **Écran titre** : résumé de la sauvegarde (lieu, temps de jeu, badges, TeilleDex, médailles, défis restants).

## Lancer le prototype

Le jeu est en HTML/JavaScript (aucune dépendance). Les JSON sont chargés par `fetch`, il faut donc un serveur local :

```bash
node serve.mjs
```

Puis ouvrir http://localhost:8000. Contrôles : flèches/ZQSD, Entrée/Espace pour valider, Échap/X pour le menu ou retour.

### Structure du code (`src/`)

| Fichier | Rôle |
|---|---|
| `main.js` | Boucle de jeu, écran titre, passage carte ↔ combat |
| `data.js` | Chargement des JSON et index par ID (`DB`) |
| `state.js` | État de partie et sauvegarde (localStorage) |
| `creature.js` | Instances de bouteilles/cocktails (PV, PP, statut) |
| `maps.js` | Cartes en tuiles et rendu |
| `world.js` | Exploration, PNJ, dialogues, rencontres, menu |
| `battle.js` | Combat : dégâts, profils, statuts, capture, fuite |
| `audio.js` | Musiques en boucle avec fondu (`Home music.mp3` en exploration, `fight music.mp3` en combat) |
| `sprites.js` | Bouteilles (silhouette par famille, style par bouteille) et cocktails (verre, couleur, garniture) dessinés en vectoriel |
| `icons.js` | Icônes Lucide (`assets/icons/`, licence ISC) dans les menus |
| `menus.js` | Écrans plein écran : Sac (5 onglets), TeilleDex, Équipe (résumé, réordonner), Cave |
| `fx.js` | Animations d'attaques : 15 types (impact, éclaboussure, bulles, feu, glace…) choisis selon le nom et l'effet de l'attaque |
| `characters.js` | Joueur et PNJ dessinés en vectoriel, 4 directions, marche animée |
| `ui.js` / `input.js` | Boîtes de texte, menus, clavier |

### Déjà jouable

- **Zone 1** : Bourg-la-Soif avec le Professeur Alambic (choix du starter, Paniers et Shaker donnés selon `npcs.json`) et la Patronne du Comptoir (soin + sauvegarde).
- Rayons du Supermarché : rencontres sauvages tirées de `zones.json`, pondérées par rareté. Chantal de la Caisse Rapide garde la sortie nord (duel, badge Ticket de Caisse, Super Caddie).
- **Route des Cuves** : chemin fleuri avec lanternes, bancs et dresseurs K.O. qui cuvent au bord du chemin.
- **Zone 2 – Cave à vin** : cave sombre éclairée aux bougies, casiers à bouteilles (rencontres B09, B11, B12, B13), Caviste (soin) et Sommelier Édouard (badge Tire-Bouchon, Shaker inox).
- Kir Normand (C41) n'a pas encore d'attaques : il utilise temporairement celles du Cidre Loïc Raison (B20).
- Combat au tour par tour : formule de dégâts de `config.json`, matrice des profils, PP, précision, ordre par Service, 5 statuts appliqués via `mechanics`, capture avec les caddies, fuite, changement de bouteille, défaite → retour au Comptoir.
- Sprites vectoriels pour les 20 bouteilles et 42 cocktails : aperçu sur http://localhost:8000/galerie.html.

### Direction artistique

- **Extérieurs** (`src/terrain.js`) : herbe texturée, chemins et eau aux bords arrondis, hautes herbes en touffes, arbres en masses de feuillage, maisons à colombages dessinées comme des bâtiments entiers.
- **Bouteilles et cocktails** (`src/sprites.js`) : chaque bouteille a sa silhouette, sa matière (verre teinté, cristal, céramique), son bouchage et son étiquette dans l'esprit de la vraie, sans copier de logo déposé. Chaque cocktail est servi dans son verre d'usage (tumbler, highball, coupe, martini, flûte, mug en cuivre, bolée…) avec glace, givrage et garnitures. Aperçu : `galerie.html`.
- **Objets** (`src/itemart.js`) : les 47 objets du sac (caddies, shakers, soins, 36 ingrédients), les objets clés et les badges ont chacun leur illustration. Aperçu : `galerie.html`.
- **Animations de combat** (`src/fx.js`) : moteur de particules physique (gravité, frottement, traînées, lueur), 15 chorégraphies d'attaque avec tremblement d'écran et flash d'impact, et animation de K.O. (la bouteille se fêle, tombe, se répand et s'efface).
- **Personnages** (`src/characters.js`) : proportions élancées, membres arrondis, couleurs légèrement désaturées.
- **Interface** (`src/ui.js`) : verre fumé et liseré doré pour le HUD, papier crème pour les panneaux, polices Inter et Playfair Display (chargées depuis Google Fonts, repli sur les polices système hors ligne).
- **Combats** (`src/arenas.js`) : un décor par lieu (prairie, supermarché, cave, ruelle de nuit, boîte de nuit), arrière-plan flouté et vignettage.
- Débogage : `window.teilledex` donne accès à l'état et à la scène depuis la console du navigateur.

### Décisions prises en attendant le Sheets

- Zone 4 : Sœur Verveine, le Quai des Chais, l'énigme des vannes, les quêtes annexes et la fuite de la Gourou vers le Terroir Gascon sont des ajouts. L'équipe de la Gourou suit la règle des champions (1 à 3 boissons de la zone `distillerie`, Penicillin C20 en signature, niveau 26-27).
- Ajouts inspirés de ce que demandent les joueurs du genre : lisibilité des faiblesses, avance rapide, revanches pour limiter le grind, voyage rapide.

- Niveaux, expérience et niveau requis pour évoluer : non définis dans le Sheets. Formules réglables dans `src/creature.js` (`levelMult`, `xpToNext`, `xpReward`, `EVO_LEVEL`) et niveaux des cartes dans `MAP_LEVELS` (`src/world.js`).
- Les rencontres aléatoires sont remplacées par des bouteilles visibles. Les coefficients de météo et le bonus des bouteilles vieillies sont des propositions, réglables dans `src/weather.js` et `src/world.js`.

- Équipe de Dédé : Old Fashioned (C17) en signature, renforts parmi B04, B06, B17, B18 et C38 (réglé par simulation : ~60 % de victoires à 2 boissons, ~20 % à 3, pour une équipe de milieu de jeu).
- Premier duel de Kévin : Cidre (B20) + le starter qui contre le tien.
- Shaker : ingrédients consommés même en cas d'échec ; la 2e bouteille d'une fusion seulement en cas de réussite ; le meilleur Shaker du sac est utilisé.
- Sources d'ingrédients : butin de combat (35 %), objets cachés, dresseurs, échange chez l'Épicier de nuit.

### Prochaines étapes suggérées

Niveaux/XP, combat contre le rival Kévin et Chantal (champion zone 1), effets texte des attaques (baisses de stats, priorité), évolution au Shaker, autres zones, vrais sprites.

## Interface « Comptoir de nuit » (Figma)

Toute l'interface suit un kit maquetté dans Figma (fichier « TeilleDex — UI Kit » : https://www.figma.com/design/Hb0ZYSsR5ZxHtJOXPY21fk).
- **Fondations** : variables de couleur (surfaces, or, texte, états, profils), échelle typographique, grille de 4 px.
- **Écrans** : exploration + dialogue, menu pause, combat, équipe — au format natif 320 × 240.

Côté code, les jetons sont dans `C` (`src/ui.js`, mêmes noms que les variables Figma) et les briques communes sont
`glass` (panneau HUD), `box` (carte), `selection`, `chip`, `bar`, `hpBar`, `keycap` / `keyHints` (légendes de touches).
Un seul thème sombre partout ; l'or est réservé à la sélection et aux titres.

## 3D : verre et décors intérieurs

- **Bouteilles en combat** (`src/battle3d.js`, `upgradeMaterial`) : verre à transmission (réfraction, teinte du verre),
  reflets ajoutés par une couche additive (Fresnel + traits de lumière), liquide qui ondule et penche quand la bouteille
  bouge (ressort amorti). Les alcools limpides ne dessinent pas de liquide : le verre réfracte le décor.
- **Lieux intérieurs** (`src/world3d.js`, `roomShell`) : une pièce entoure la carte (soubassement avec la tuile de mur de
  la carte, corniche, mur haut à pilastres) ; plus de vide noir au-delà des bords.
