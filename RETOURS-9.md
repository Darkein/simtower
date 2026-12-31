# Retours 9 : la vieille ville

Deuxième des quatre nouveaux lieux annoncés dans `RETOURS-8.md`. Choix faits en interview le 30 décembre 2026. Réalisée le 31 décembre 2026.

Ce qui n'a pas été demandé au joueur est regroupé en section 8, même si les autres sections l'énoncent comme une règle. Les chiffres sont ceux que les robots ont réglés ; `DECISIONS.md` dit ce qui a changé en route, et pourquoi.

## 1. Décisions

| Sujet | Décision |
|---|---|
| Terrain | Plusieurs bâtiments anciens côte à côte. Pas de tour neuve. On ne construit rien hors de leurs murs : ni étage de plus, ni agrandissement |
| Allure | Six bâtiments serrés, de 4 à 14 étages, sur 205 cases |
| Différence entre eux | Leur forme seulement, aucun avantage propre |
| Départ | Tous au joueur, tous en ruine. Seulement des déblais, avec parfois une trouvaille dessous |
| Déblais | On paie pour nettoyer un tas, et la place est libre aussitôt. Elle reçoit des locaux ordinaires. Plus l'étage est haut, plus c'est cher ; le prix ne dépend pas des étoiles |
| Déblais laissés en place | Ils gênent les locaux juste à côté, à gauche et à droite. On peut les traverser à pied |
| Surprise | Parfois une trouvaille sous un tas. Gardée, elle profite aux locaux de son étage, jusqu'à 12 cases à gauche et à droite. Cédée, elle rapporte de l'argent et libère la place |
| Déplacements | D'un bâtiment à l'autre par la rue, à pied. Chacun a sa porte et ses ascenseurs |
| Fin | Le grand projet va où l'on veut, s'il y a la place : 10 cases de large sur 3 étages, au-dessus du rez-de-chaussée |
| Public | Vocation culture ; touristes et artistes plus nombreux |
| Décor | Vieille ville italienne |
| Réalisation | Le moins de sur-mesure possible : les nouvelles règles doivent servir à de futurs lieux |

**Écarté** : murs classés à découvrir (payer pour être plus gêné qu'avant), restauration d'un bâtiment d'un seul coup, chantiers qui durent, bâtiments à acheter ou ouverts par les étoiles, nettoyage automatique en construisant, locaux anciens à rénover, déblais propres à chaque bâtiment.
**Gardé pour un autre lieu** : les passerelles entre bâtiments.

Les décisions de `RETOURS-8.md` restent valables : peu d'idées, jamais de game over, même durée de partie, partie exigeante au choix, ouverture après une tour terminée, le joueur juge à la fin.

## 2. L'idée

**La place est comptée, et elle se paie deux fois : pour la nettoyer, puis pour la remplir.** Ailleurs, on monte quand la place manque. Ici, il faut choisir ce qui mérite la sienne.

Trois choix reviennent toute la partie :

1. **Où nettoyer ?** Finir un coin, pour que rien ne gêne ses locaux, ou aller chercher la place dont on a besoin ailleurs. En bas, c'est moins cher ; en haut, il y a la vue.
2. **Garder ou céder** une trouvaille, selon ce qui l'entoure.
3. **Que mettre là ?** Un local ouvert aux visiteurs fait venir bien plus de monde par case qu'un logement.

## 3. Les règles

### 3.1 Les bâtiments

| Bâtiment | Cases de large | Étages au-dessus du rez-de-chaussée | Caves | Cases en tout |
|---|---|---|---|---|
| Halles | 44 | 4 | 1 | 264 |
| Maison de marchand | 24 | 10 | 1 | 288 |
| Campanile | 12 | 14 | 0 | 180 |
| Palazzo | 30 | 11 | 3 | 450 |
| Hospice | 30 | 12 | 2 | 450 |
| Couvent | 40 | 9 | 2 | 480 |

- En tout 2 112 cases, et cinq rues de 5 cases.
- **Est-ce assez ?** La 5e étoile demande 2 500 personnes. Une ville un peu plus petite (2 008 cases), remplie automatiquement, en accueillait 2 815 en culture, 2 638 en tourisme et 3 241 en affaires, visiteurs compris. Garder toutes les trouvailles prend la place d'environ 120 personnes : en tourisme, c'était trop juste, d'où 104 cases de plus. À vérifier avec les robots.
- Chaque bâtiment a une **vieille cage d'escalier** contre un de ses murs : une colonne de 2 cases déjà libre, de la cave au dernier étage. On y pose un ascenseur dès la première minute. L'escalier lui-même a disparu. Le reste de l'étage est d'un seul tenant, pour les locaux larges.
- Le rez-de-chaussée du palazzo, au centre, est déjà libre : le hall y est, avec 18 cases à côté.
- Les planchers existent déjà : ils ne coûtent rien.
- Aucun bâtiment n'atteint le 15e étage : l'ascenseur express et les halls d'étage n'existent pas dans ce lieu.
- **5e étoile** : elle demande 20 étages occupés. On additionne ceux de tous les bâtiments.

### 3.2 Les déblais

- Un tas fait 1 étage de haut et 4 à 6 cases de large. Il y en a près de 400.
- **Nettoyer coûte plus cher en hauteur** : 1 700 € par case au rez-de-chaussée et dans les caves, puis 400 € de plus par étage.
- **Le prix ne dépend pas des étoiles** : sinon, on retarderait exprès une étoile pour nettoyer moins cher.

| Tas de 5 cases | Prix |
|---|---|
| Cave ou rez-de-chaussée | 8 500 € |
| 5e étage | 18 500 € |
| 10e étage | 28 500 € |
| 14e étage, en haut du campanile | 36 500 € |

- Nettoyer toute la ville coûte environ 6,7 millions. Le haut coûte quatre fois plus que le bas, mais les chambres d'hôtel y gagnent la vue à partir du 10e étage, comme ailleurs.
- **On nettoie d'abord, on construit ensuite.** Un local, un ascenseur ou un escalier ne se pose que sur des cases libres, comme partout ailleurs dans le jeu.
- On peut nettoyer partout, même là où personne ne peut encore aller.
- **Gêne** : −10 points d'humeur par tas juste à côté du local, à gauche ou à droite. Rien au-dessus ni en dessous : on ne voit pas les déblais des autres étages.
- Nettoyer ne s'annule pas, même en pause : sinon, on regarderait sous tous les tas sans payer.
- Les déblais ne reviennent jamais, même après une démolition.

### 3.3 Les trouvailles

Fresque, vieille cheminée ou voûte : trois images, une seule règle.

| | Gardée | Cédée à la ville |
|---|---|---|
| Place | Elle reste là : on ne peut rien construire à sa place | Libre aussitôt |
| Effet | Locaux du même étage et du même bâtiment, jusqu'à 12 cases à gauche et à droite : +8 d'humeur. Commerces parmi eux : revenus doublés. Une seule fois, même avec deux trouvailles | 120 000 €, toujours le même montant |

- Il y en a 15 par partie, au moins 2 par bâtiment. Leur place change à chaque partie, et l'une d'elles est juste au-dessus du hall.
- Rien ne les annonce avant de nettoyer.
- Une trouvaille est gardée d'office : aucune fenêtre n'oblige à répondre. On peut la céder plus tard, pour le même montant. Céder est définitif.
- Creuser au hasard pour vendre fait perdre de l'argent, dans chaque bâtiment. Seule exception voulue : la trouvaille près de l'entrée, un coup de pouce du début.
- « Commerces » veut dire les locaux de cet onglet : cafés, restaurants, boutiques, cinéma… Les autres ne gagnent que l'humeur.
- **Le bon choix dépend du moment et de l'endroit.** Au début, l'argent manque : on cède. Plus tard, une trouvaille entourée de commerces rapporte bien plus que son prix. À la fin, on peut la céder pour payer le grand projet.

### 3.4 Les déplacements

- Un ascenseur ou un escalier ne sert que son bâtiment.
- Pour changer de bâtiment, on descend, on traverse la rue et on remonte.
- **Habitants, employés et personnel** entrent et sortent par la porte du bâtiment où ils vont. **Visiteurs et clients des chambres d'hôtel** passent d'abord par l'accueil d'un hall, celui qui leur fait perdre le moins de temps, attente et marche comprises. Avec une seule entrée pour toute la ville, la marche coûte tant d'humeur que la 5e étoile devient hors d'atteinte (mesuré : note de 3,6 à 3,8, pour 4 demandé).
- Les distances comptées en étages (jardin, café, salle de repos) valent d'un bâtiment à l'autre : la ville est un seul quartier.
- Bruit et coupure de courant ne touchent que le bâtiment concerné.
- Les parkings vont dans les caves, comme ailleurs. Les voitures entrent par l'arrière, qu'on ne voit pas.

## 4. Ce que voit le joueur

- **Placer un local** : rien ne change, ni au doigt ni à la souris. Le jeu ne propose que des places libres. Sur des déblais, l'aperçu refuse et dit « Déblaie d'abord ».
- **Nettoyer** se fait avec l'outil « Démolir », qui existe déjà. Sur un tas, il dit « Déblayer, 18 500 € » et combien de locaux voisins ce tas gêne.
  - À la souris : un clic par tas. Le prix est affiché avant de cliquer, et un seul clic suffit, comme pour construire un local. Un double clic trop rapide ne nettoie qu'un tas, car c'est de l'argent qu'on ne récupère pas.
  - Au doigt : on touche le tas, puis le bouton « Déblayer », à la place du bouton « Démolir ».
  - L'outil reste en main et vise ensuite le tas d'à côté : pour nettoyer une rangée, on appuie plusieurs fois au même endroit.
  - Toucher un tas sans outil prend « Démolir » en main, avec ce tas déjà visé. Un tas n'a pas de fiche.
- **Où poser le premier ascenseur** : la vieille cage d'escalier doit se remarquer sans texte.
  - Elle se voit : une colonne vide et claire, du haut en bas du bâtiment, avec la trace des anciennes marches sur le mur. Les déblais autour sont sombres.
  - Quand on choisit « Ascenseur », les vieilles cages encore vides s'éclairent dans tous les bâtiments, et l'aperçu se place de lui-même dans la plus proche.
  - Au début de la partie, Odette montre celle du palazzo : « Ici, par exemple ».
- **Trouvaille** : elle brille, et sa fiche propose « La garder » ou « La céder, +120 000 € ».
- **Fiche d'un local** : « Déblais à côté » compte parmi les gênes, « Près d'une fresque » parmi les plaisirs. L'aperçu le dit aussi avant de construire, et l'étage qu'elle atteint s'éclaire, comme quand on la choisit.
- **Hors des murs** : refusé, avec une phrase. Quand on tient un outil, un trait fin entoure le bâtiment visé.
- **Place qui reste** : l'aperçu la donne, comme dans le sous-sol du désert.
- **Plan** : plus large que haut ici, et il montre la partie visible dans les deux sens. Au téléphone, on ne voit qu'un bâtiment à la fois : le plan sert à changer de bâtiment.
- **Odette** ouvre la partie par une carte sur les déblais et une sur les trouvailles. Quand tout est plein, elle conseille de nettoyer un autre coin, pas de monter. Dès la 4e étoile, elle conseille de garder la place du grand projet : 10 cases sur 3 étages. Elle ne demande jamais d'allonger un ascenseur plus haut que son bâtiment.
- **Demandes** qui supposent une tour haute : elles ne sont proposées que si un bâtiment peut y répondre.
- Tout tient de 320 à 1920 px, au doigt comme à la souris.

## 5. Décor et son

- Façades ocre, rose, crème, brique et pierre, volets verts, arcades, toits de tuiles. Collines, cyprès et pins parasols, dôme et clochers au loin. Fontaine, lanternes.
- **Chaque bâtiment se reconnaît de loin** à sa forme et à son toit : flèche, loggia, clocheton, balustrade.
- **Rues piétonnes**, avec quelques Vespa et vélos : on voit bien les gens traverser.
- Un peu de pluie, sans aucun effet sur le jeu.
- **Déblais** : un tas bas au fond de l'étage, gravats, poutres et tuiles, avec de quoi passer devant. Les mêmes dans tous les bâtiments.
- **La façade revit** : plus un bâtiment est déblayé, plus il embellit. Enduit repeint, volets remis, fleurs aux fenêtres, linge qui sèche. On voit de loin où l'on en est.
- **La nature a poussé** : lierre sur les murs, herbes et petit figuier dans les étages en ruine. Tout disparaît quand on déblaie.
- **Des animaux** : pigeons qui s'envolent quand on déblaie, chats endormis sur les tas, chauves-souris qui sortent des caves le soir.
- **Lumière et poussière** : rayons de soleil par les trous des murs, poussière qui flotte, nuage de poussière quand un tas disparaît. Rien de cela ne bouge quand le joueur a demandé moins d'animations.
- Tout cela ne change aucune règle.
- Un morceau de 6 parties, avec mandoline et guitare. Ambiance : cloches, martinets, fontaine, grillons la nuit.
- Quatre heures du jour, encres du lieu (255 au plus), image du choix de lieu, capture pour le README.

## 6. Technique

**Demande du joueur : le moins de sur-mesure possible.** La vieille ville n'est qu'une combinaison de briques réutilisables. Aucune règle ne teste le nom du lieu ; tout est décrit dans `Place`.

| Brique | Ce qu'un lieu peut décrire | La vieille ville l'utilise pour |
|---|---|---|
| **Plusieurs bâtiments** | Une liste : position, largeur, étages, caves, porte. Un lieu qui ne dit rien a un seul bâtiment, sur tout le terrain | Six bâtiments séparés par des rues |
| **Déjà construit** | Pour chaque bâtiment, les planchers, les locaux et les ascenseurs présents au départ | Tous les planchers, et le hall du palazzo |
| **Non modifiable** | Pour chaque bâtiment : peut-on ajouter des planchers dans ses limites ? | Aucun des six ne le permet |
| **Déblais** | Où ils sont, la largeur des tas, le prix en bas et par étage, la gêne pour les voisins | Partout, sauf les vieilles cages et le rez-de-chaussée du palazzo |
| **Trouvailles** | Combien, le minimum par bâtiment, le montant quand on les cède, l'effet sur les voisins | 15 par partie |
| **Effet sur ce qui touche** | Humeur, public et ventes en plus ou en moins, et jusqu'où à gauche et à droite | Déblais (−) et trouvailles (+) |

- **Chaque brique marche seule**, sans les autres (sauf les trouvailles, qui se cachent sous des déblais) : des déblais dans une tour ordinaire, un bâtiment figé à côté d'une tour qui monte, deux tours neuves sur un même terrain.
- Les briques se règlent par bâtiment quand cela a un sens, pas seulement pour tout le lieu.
- **Le dessin suit la même idée** : couleur des murs, toit, sorte de déblais et de trouvailles sont des données. La façade qui revit dépend de la part déblayée, dans n'importe quel lieu qui a des déblais.
- **Les textes des règles ne nomment pas le lieu** : « Hors des murs », « Déblaie d'abord ».
- **Limite** : on ne construit que ce dont la vieille ville a besoin ou que cette liste nomme. Pas de passerelles ni d'options sans usage : elles s'ajouteront le jour venu.

À quoi cela servira ensuite, sans que ce soit réalisé maintenant : la roche de l'île volcanique est une autre sorte de déblais, plus chère ; la ville sur l'eau est un lieu à plusieurs bâtiments, où des passerelles s'ajouteraient aux trajets.

- **Trajets** : le réseau raisonne par étage ; il raisonnera par étage **et** par bâtiment, le rez-de-chaussée étant commun. L'interface en a une copie (`src/ui/reach.ts`), à changer en même temps. C'est la partie la plus risquée.
- **Trajet trop long** : on ne prend pas plus de trois ascenseurs ou escaliers de suite. D'un bâtiment à l'autre, le trajet se calcule en deux fois, avant et après la rue.
- **Affichage** : un étage est aujourd'hui une seule bande continue. Il en faudra une par bâtiment, partout où elle est lue (murs, toits, vue de loin, plan, files d'attente, pluie, numéros d'étage).
- **Déblais** : une liste à part dans la sauvegarde, et non des locaux, pour ne pas ralentir le jeu ni grossir les sauvegardes. Absente des autres lieux.
- **Choix du hall** : il tient compte de la marche dès qu'un lieu a plusieurs bâtiments ; dans les lieux à un seul bâtiment, rien ne change.
- **Tirage des trouvailles** : au départ, avec un tirage à part, tiré de la graine.
- Les quatre lieux actuels gardent exactement la même empreinte, et les anciennes parties s'ouvrent sans changement.
- Une fois le lieu en ligne, un bâtiment ne pourra plus que grandir : le réduire laisserait des locaux hors des murs.

**Partie exigeante** : gêne des déblais −15 par tas.

## 7. Critères de fin

Robots : 3 vocations × 5 graines.

| Contrôle | Critère |
|---|---|
| Joueur appliqué | Finit entre les jours 133 et 163 dans toutes les parties |
| Vocations | La plus lente met au plus 25 % de temps de plus que la plus rapide |
| Début | 2e étoile au plus 5 jours plus tard qu'en ville (médianes) |
| Joueur qui nettoie tout, rangée par rangée (nouveau robot) | Finit au moins 3 % plus tard que le joueur appliqué (médiane des 15 parties) |
| Joueur qui ne nettoie que le strict nécessaire et ignore la gêne (nouveau robot) | Finit au moins 1 % plus tard : le joueur a voulu une gêne qui porte moins loin |
| Joueur qui nettoie toujours le tas le moins cher (nouveau robot) | Même critère |
| Joueur qui cède tout, joueur qui garde tout (deux nouveaux robots) | Même critère pour les deux, et 8 % d'écart au plus entre eux (médianes) |
| Joueur qui remplit de logements (nouveau robot) | Finit au moins 10 % plus tard, ou jamais |
| Creuser un bâtiment jusqu'à ses deux premières trouvailles et les céder | Coûte plus que cela ne rapporte, dans les six bâtiments |
| Démolitions du joueur appliqué | Au plus 10 % des locaux construits : au-delà, agrandir la ville |
| Place à la fin | Au moins 85 % des cases portent un local, un ascenseur ou une trouvaille gardée (médiane) : la place est vraiment comptée |
| Briques indépendantes | Un essai par brique, dans un lieu inventé pour les tests : déblais seuls dans une tour ordinaire, deux tours neuves côte à côte, un bâtiment figé à côté d'une tour qui monte, un lieu qui commence avec des locaux. Aucun de ces essais n'utilise la vieille ville |
| Code | Aucune règle, ni aucun écran, ne cite la vieille ville par son nom, hors décor, musique et textes de présentation |
| Trajets | Personne ne reste bloqué entre deux bâtiments ; simulation et interface d'accord sur ce qui est desservi |
| Exigeante | Critères de `RETOURS-8.md`, section 7 |
| Autres robots | Critères actuels de `balance.ts` tenus |
| Ville, mer, montagne, désert | Même empreinte qu'avant, à graine et commandes égales |
| Performance | Seuils de la section 10 de `SPEC.md` tenus sur une ville 5★ |
| Parties dans Chrome | Un essai du lieu : vieilles cages éclairées au choix de l'ascenseur, ascenseur posé dans l'une d'elles, tas nettoyé seul, local refusé sur des déblais puis posé, trouvaille gardée puis cédée, refus hors des murs, client qui traverse la rue |
| Textes | `npm run e2e:texts` sans défaut |
| Image | Captures à quatre heures du jour, ville en ruine et ville 5★, regardées une à une, à 320 px aussi |

Un seuil manqué après trois approches documentées est noté dans `PROGRESS.md` avec sa mesure, et le joueur tranche.

### Ordre de travail

1. Les briques « plusieurs bâtiments », « déjà construit » et « non modifiable » : contours, trajets, affichage. Les quatre lieux actuels ne changent pas.
2. Les briques « déblais », « trouvailles » et « effet sur ce qui touche », avec un décor provisoire.
3. Robots et premier réglage. **Si garder, céder et l'ordre du nettoyage ne changent rien au résultat, revoir la règle avant de dessiner.**
4. Décor, dessins, musique, textes, interface.
5. Réglage final, relectures, README, DECISIONS et PROGRESS.

## 8. Proposé, à confirmer

Points que l'interview n'a pas tranchés. Sans avis contraire, ils seront réalisés ainsi.

1. La forme exacte des six bâtiments, et tous les chiffres.
2. La vieille cage d'escalier et le rez-de-chaussée du palazzo déjà libres au départ.
3. Un seul clic par tas à la souris ; après un nettoyage, l'outil vise le tas d'à côté ; toucher un tas sans outil prend « Démolir » en main.
4. Nettoyer ne s'annule pas.
5. Une trouvaille gardée peut être cédée plus tard, pour le même montant.
6. Les trois sortes de trouvailles ont le même effet.
7. La 5e étoile additionne les étages de tous les bâtiments.
8. Pas d'ascenseur express ici.
9. Chacun entre par la porte de son bâtiment ; seuls les visiteurs et les clients des chambres d'hôtel passent par un hall.
10. Rues piétonnes, et un peu de pluie sans effet.
11. Le lieu s'ouvre après une tour terminée, comme le désert, et porte la mention « Difficile ».
12. Un café, un jardin ou un restaurant compte pour toute la ville, même dans un autre bâtiment : seul l'écart d'étages est regardé.
13. Le bruit et les coupures de courant restent dans leur bâtiment.
14. 15 trouvailles par partie, au moins 2 par bâtiment, gardées d'office.
15. On peut nettoyer partout, même là où personne ne peut encore aller.
16. Les vieilles cages d'escalier s'éclairent quand on choisit « Ascenseur ».
17. Les parkings dans les caves, les voitures par l'arrière.

## 9. Risques

| Risque | Réponse |
|---|---|
| Des briques trop générales, longues à faire et jamais utilisées | Seulement celles du tableau de la section 6, chacune avec son essai |
| Les trajets par bâtiment changent le cœur du jeu | Faits en premier, seuls, avec l'empreinte des quatre lieux comme preuve |
| Les robots ne savent jouer que d'une tour autour d'un hall | Leur plan est à refaire par bâtiment ; aucun réglage n'est possible avant |
| Il faut démolir les premiers logements pour finir | Odette le dit tôt : les visiteurs comptent. Mesuré ; sinon, 100 à 150 cases de plus |
| Nettoyer devient une corvée de clics | L'outil « Démolir » passe au tas suivant, et le bouton reste sous le doigt. Près de 400 tas par partie, contre 460 à 660 locaux construits d'habitude : si c'est trop en jouant, faire des tas plus larges |
| Garder ou céder n'est pas un vrai choix | Deux robots le mesurent ; l'effet et le montant ont changé, voir `DECISIONS.md` |
| Nettoyer ne coûte plus rien en fin de partie, car les revenus montent et le prix non | La place reste rare, c'est elle qui compte alors. Mesuré ; sinon, augmenter le supplément par étage |
| La ville est illisible à 320 px | Bâtiments reconnaissables à leur toit, plan plus large ; regardé avant de dessiner le reste |
| Le tourisme, le moins dense, manque de place | Un ou deux étages de plus au couvent ou au palazzo, avant de toucher aux étoiles |
