# Retours 8 : nouveaux lieux et partie exigeante

Demande du joueur : de nouveaux lieux, plus difficiles, quitte à ajouter des mécaniques. Choix faits en interview le 29 décembre 2026. Rien n'est encore réalisé.

Les chiffres sont un point de départ : les robots d'équilibrage les règlent. Ce qui n'a pas été demandé au joueur est marqué **(proposé)** et regroupé en section 9.

## 1. Décisions

| Sujet | Décision |
|---|---|
| Source de la difficulté | Une règle propre au lieu, un terrain contraint, une économie serrée. Pas de catastrophes |
| Sobriété | Une seule idée forte pour chacun de ces trois points, par lieu. Les idées écartées servent à d'autres lieux |
| Nouveaux lieux | Désert, île volcanique, vieille ville classée, ville sur l'eau. Le désert d'abord, puis une livraison par lieu |
| Durée | La même qu'aujourd'hui pour qui joue bien. L'écart se creuse entre bien et mal jouer |
| Échec | Jamais de game over |
| Partie exigeante | Au choix au départ, dans tous les lieux : les erreurs coûtent plus cher |
| Ouverture | Ville, mer et montagne dès la première partie. Les nouveaux lieux après une tour terminée, n'importe où |
| Validation | À la fin seulement |

## 2. Livraison 1 : désert, partie exigeante, ouverture des lieux

Elle est complète, équilibrée, et ouvre les anciennes parties. Les trois autres lieux (section 8) auront chacun leur interview, leur spec et leur livraison.

**Hors périmètre** : tempêtes de sable et autres événements, eau à gérer, nouveau public, nouvelle figure, faillite, horaires réglables par le joueur.

## 3. Le désert

| | |
|---|---|
| Gabarit | 80 cases de large, 60 étages, 4 sous-sols |
| Publics favorisés | Cadres et touristes, +30 % |
| Vocation favorisée | Affaires : revenus +25 % |
| Règle | La chaleur, et des journées coupées en deux |
| Terrain | Du sable : il faut des fondations pour monter |
| Économie | Charges +10 %, plus le prix des fondations et de la climatisation |
| Décor | Dunes, palmiers, air qui tremble à midi, couchers de soleil, nuits très étoilées. Jamais de pluie |

### 3.1 Chaleur

Chaque local a un niveau, recalculé à chaque changement de la tour, comme le bruit. On compte deux expositions :

- **Façade** : moins de 8 cases bâties entre le local et le vide, d'un côté ou de l'autre, sur son étage.
- **Toit** : rien de bâti au-dessus d'au moins la moitié du local.

Un local ou une gaine fait de l'ombre ; un plancher nu, non. Un local de plusieurs étages prend le niveau de son étage le plus chaud.

| Expositions | Niveau | Humeur |
|---|---|---|
| Aucune, ou local en sous-sol | Frais | 0 |
| Une | Chaud | −5 |
| Deux | Brûlant | −12 |

- Familles et retraités la supportent mal : effet × 1,5, comme pour tout ce qu'un public rejette.
- **Ne craignent pas la chaleur** : hall, jardin, parking, locaux du personnel, climatisation, fondations, piscine, bar panoramique. Placés en façade ou sous le toit, ils abritent les autres : c'est le cœur du casse-tête.
- Le niveau ne varie pas avec l'heure : l'après-midi se joue dans les horaires (3.3).
- Construire au-dessus d'un étage le rafraîchit. Démolir peut réchauffer les voisins.

### 3.2 Climatisation, nouveau local

| Étoile | Cases | Prix | Entretien par jour | Bruit | Étages |
|---|---|---|---|---|---|
| 1★ | 4 × 1 | 35 000 € | 600 € | moyen | tous |

- Elle baisse d'un niveau la chaleur sur son étage, les deux du dessus et les deux du dessous. Deux climatisations ne s'ajoutent pas : un local brûlant reste chaud.
- Son bruit gêne les locaux calmes voisins, selon la règle actuelle.
- Elle s'use et tombe en panne comme un autre local. En panne, elle ne rafraîchit plus. Aucune équipe, aucun lien entre voisines.
- Comme aujourd'hui, rien ne s'use avant la 2e étoile.
- Elle n'apparaît dans la liste de construction que dans le désert.

### 3.3 Journées coupées en deux

Le lieu impose ses horaires ; il n'y a aucun réglage. Aucun client n'entre entre 13 h et 17 h. Les derniers entrent assez tôt pour sortir avant minuit, heure où le jeu clôt la journée.

| Local | Matin | Soir |
|---|---|---|
| Boulangerie | 7 h à 12 h | 17 h à 21 h |
| Café | 8 h à 13 h | 17 h à 23 h |
| Restaurant | 11 h 30 à 13 h | 19 h à 22 h |
| Boutique, grand magasin | 9 h à 13 h | 17 h à 22 h |
| Cabinet médical | 8 h à 12 h | 17 h à 20 h |
| Coworking | 7 h à 10 h | 17 h à 19 h |
| Centre de conférences | 8 h à 10 h | 17 h à 19 h |
| Spa, piscine | 9 h à 11 h | 17 h à 21 h |
| Galerie, musée, médiathèque | 9 h à 11 h | 17 h à 21 h |
| Bar panoramique | | 17 h à 22 h |
| Salle de spectacle | | 18 h à 21 h 30 |
| Cinéma, séances | | 18 h, 20 h et 22 h |

Ce sont des heures d'entrée, comme dans `catalog.ts`.

- **Bureaux et sièges** : arrivée de 6 h 30 à 8 h 30, déjeuner de 11 h 30 à 12 h 30, départ de 13 h à 14 h 30. Même loyer.
- **Équipes** : une seule par local, en pause pendant la fermeture. À l'accueil, à la technique et à la sécurité, la seconde équipe travaille de 15 h à 23 h.
- **Effet voulu** : une vague le matin, un creux, une grosse vague le soir. Les ascenseurs se dimensionnent pour le soir, et non pour l'arrivée des cadres.
- La plage « soir » des priorités d'ascenseur va jusqu'à 23 h dans le désert, au lieu de 21 h.

### 3.4 Fondations, nouveau local

Le sable porte 10 étages au-dessus du rez-de-chaussée. Chaque fondation en ajoute 10, pour toute la tour.

| Étoile | Cases × étages | Prix | Entretien | Place |
|---|---|---|---|---|
| 1★ | 12 × 2 | 60 000 € | aucun | sous-sols seulement |

- Cinq fondations portent les 60 étages. Elles prennent 120 des 320 cases de sous-sol, qui sont aussi les plus fraîches et les seules à recevoir des parkings, que les cadres recherchent : c'est l'arbitrage voulu.
- La limite vaut pour tout : locaux, ascenseurs, escaliers, grand projet.
- Trop haut : l'aperçu dit « Le sable ne porte que 20 étages : il faut une fondation », et propose de la construire.
- Démolir une fondation est refusé si la tour dépasse alors sa limite. Le refus dit jusqu'où redescendre.
- Ni ascenseur ni escalier ne la traverse. Elle n'a pas besoin d'être desservie. C'est le seul local de plusieurs étages permis en sous-sol.

### 3.5 Ce que voit le joueur

- **Vue « Chaleur »**, dans le désert seulement : frais, chaud, brûlant. Couleur **et** signe, comme les vues Notes et Rentabilité.
- **Aperçu** avant de construire : « Chaud : en façade », « Brûlant : en façade et sous le toit », ou « Frais ». Pour une climatisation : « Rafraîchit 6 locaux ».
- **Fiche d'un local** : la chaleur compte parmi les gênes, avec sa cause. Un indice, jamais la solution.
- **Problèmes** : un signe « chaleur » s'ajoute à ceux du bruit et de la saleté.
- **Avis** : au moins 6 phrases sur la chaleur, 3 sur la fraîcheur.
- **Hauteur permise** : une ligne discrète sur la vue de la tour quand on place quelque chose à moins de 5 étages d'elle.
- **Odette** ouvre la partie par une carte sur la chaleur et une sur les fondations. Ses conseils actuels qui citent une heure sont adaptés.
- **Demandes** : deux nouvelles, dans le désert seulement. « Une chambre au frais » (touristes : un étage de chambres sans local brûlant) et « Des nuits supportables » (retraités : aucun appartement brûlant).
- Tout tient de 320 à 1920 px, au doigt comme à la souris.

### 3.6 Décor et musique

- Tout est dessiné et joué par le code, comme le reste : décor à quatre heures du jour, 16 encres du lieu, image du choix de lieu, capture pour le README.
- Deux dessins de locaux : climatisation (en marche, en panne, nuit) et fondations.
- Un morceau de 6 parties. Ambiance : vent léger le jour, grillons le soir.

## 4. Partie exigeante

Le choix se fait au départ, à côté de « Premiers pas avec Odette » : **Détendue** (par défaut, les règles d'aujourd'hui) ou **Exigeante**. Une phrase dit ce que cela change.

| Règle | Détendue | Exigeante |
|---|---|---|
| Prêt de relance, caisse ramenée à | 40 000 € | 25 000 € |
| Part des revenus qui le rembourse | 20 % | 35 % |
| Délai entre deux prêts | 9 jours | 18 jours |
| Poids d'un avis sous 3 | 0,08 | 0,12 |
| Ville : bruit de la rue | jusqu'au 5e étage | jusqu'au 10e |
| Mer : touristes en basse saison | −60 % | −75 % |
| Montagne : tempêtes | tous les 8 à 16 jours, visiteurs −50 % | tous les 5 à 10 jours, visiteurs −65 % |
| Désert : humeur, chaud et brûlant | −5 et −12 | −8 et −18 |

- Toujours pas de game over, et le prêt reste toujours possible au bout du délai.
- **Changer d'avis** : on passe en « détendue » à tout moment, depuis le menu, après confirmation. Les règles changent aussitôt, la dette reste. On ne revient pas en arrière, et cette partie ne donne plus la marque.
- **Marque** : finir une tour en exigeante met une marque dorée sur la carte du lieu, avec un libellé lisible : « Fini en exigeante ». Elle est gardée sur ce navigateur, comme le nombre de tours finies, et ne se perd plus.
- La barre haute et la liste des sauvegardes disent qu'une partie est exigeante.
- Une ancienne partie est détendue.

## 5. Ouverture des lieux

- Ville, mer et montagne sont ouvertes dès la première partie. Le désert s'ouvre après une tour terminée, puis chaque nouveau lieu fera de même.
- Qui a déjà fini une tour trouve le désert ouvert.
- La carte du désert porte la mention « Difficile ». Fermée, elle dit « S'ouvre après une tour terminée ».
- L'écran d'inauguration annonce le désert à la première tour finie, puis plus rien.
- L'accueil montre quatre cartes sur ordinateur et doit pouvoir en montrer sept : à partir de la cinquième, elles défilent sur le côté, comme au téléphone.

## 6. Technique

- **Aucune règle ne teste le nom du lieu** : tout passe par des champs de `Place`, que les lieux suivants réutiliseront.

| Champ de `Place` | Rôle | Fichiers touchés |
|---|---|---|
| `heat` | Largeur de façade, humeur par niveau | `survey.ts`, `moods.ts` |
| `foundations` | Étages de départ, étages par fondation | `building.ts`, `commands.ts` |
| `openings`, `shifts`, `officeHours` | Horaires du lieu, sinon ceux du catalogue | `shifts.ts`, `demand.ts`, `requests.ts`, `simulation.ts`, `staff.ts`, `time.ts`, fiche d'un local |
| `rooms` | Locaux propres au lieu | liste de construction, `progress.ts` |
| `opensAfter` | Tours à finir | `PlaceCard.vue`, `opening.ts` |

- `openings` est lu à une dizaine d'endroits dans `roomSpec` : les faire tous passer par une seule fonction qui connaît le lieu, **avant** d'ajouter le désert. Les trois lieux actuels doivent alors donner exactement le même état, vérifié par empreinte.
- Partie exigeante : un champ de plus dans la configuration. Absent, il vaut « détendue » ; la version de sauvegarde ne change pas.
- La chaleur se calcule dans `surveyRooms`, une fois par changement de la tour, jamais à chaque tick.
- `LAYOUTS` des robots, décors, encres, lumière, ambiance et musique sont indexés par lieu : TypeScript signale les oublis.

## 7. Critères de fin

Robots : 3 vocations × 5 graines par lieu.

| Contrôle | Critère |
|---|---|
| Désert, joueur appliqué | Finit entre les jours 133 et 163 dans toutes les parties |
| Désert, vocations | La plus lente met au plus 25 % de temps de plus que la plus rapide |
| Désert, joueur qui ignore la chaleur (nouveau robot : ni climatisation, ni rangement) | Finit au moins 20 % plus tard, ou jamais |
| Désert, climatisation partout (nouveau robot : climatise sans ranger) | Finit plus tard que le joueur appliqué |
| Désert, tour finie | 2 à 5 fondations, et au moins un parking dans la vocation affaires |
| Désert, autres robots | Critères actuels de `balance.ts` tenus |
| Exigeante, joueur appliqué, quatre lieux | Au plus 10 % de temps de plus qu'en détendue |
| Exigeante, joueur hésitant | Retard sur le joueur appliqué plus grand qu'en détendue ; finit quand même |
| Exigeante, naufrageur | Trésorerie positive et réputation ≥ 3 en 60 jours |
| Ville, mer, montagne en détendue | Même empreinte qu'avant, à graine et commandes égales |
| Anciennes parties | S'ouvrent toutes, sans changement |
| Performance | Seuils de la section 10 de SPEC.md tenus sur une tour 5★ du désert |
| Parties dans Chrome | Un essai du désert : fondation, étage refusé puis permis, climatisation, vue « Chaleur », soirée. Un essai de la partie exigeante : départ, passage en détendue, marque |
| Textes | `npm run e2e:texts` sans défaut, désert compris |
| Image | Captures à quatre heures du jour, tour vide et tour 5★, regardées une à une |

Un seuil manqué après trois approches documentées est noté dans `PROGRESS.md` avec sa mesure, et le joueur tranche.

### Ordre de travail

1. Horaires et locaux par lieu, sans changement de jeu.
2. Partie exigeante et ouverture des lieux.
3. Règles du désert avec un décor provisoire, robots, premier réglage. **Si la chaleur ne change pas la forme des tours des robots, revoir la règle avant de dessiner** : le joueur ne jugera qu'à la fin.
4. Décor, dessins, musique, textes, interface.
5. Réglage final, relectures, README, DECISIONS et PROGRESS.

## 8. Les trois lieux suivants, esquissés

Ordre **(proposé)** : la vieille ville apporte les cases interdites, que l'île réutilise ; la ville sur l'eau, la plus risquée, vient en dernier.

| | Vieille ville classée | Île volcanique | Ville sur l'eau |
|---|---|---|---|
| Règle | Un bâtiment ancien, là au départ, à garder et à restaurer | Pas de réseau : produire son électricité et son eau | Le poids : la tour flotte, il faut équilibrer gauche et droite |
| Terrain | Vestiges dans le sous-sol, à un endroit différent à chaque partie : cases perdues, mais attrait pour les touristes | Rocher d'un côté, solide mais cher à creuser | Pas de sous-sol ; la largeur se gagne ponton par ponton |
| Économie | Chantiers lents et chers | Tout arrive par bateau : construire coûte plus cher | Chaque ponton se paie |
| Base à créer | Cases interdites, bâtiment de départ, durée de chantier | Production et consommation par étage, nouveaux locaux | Largeur qui grandit, calcul de l'équilibre |
| À trancher | Que rapporte la restauration ? Le bâtiment peut-il être relié à la tour ? | Que se passe-t-il quand le courant manque ? | Que se passe-t-il quand elle penche ? Où vont les parkings, réservés aux sous-sols et recherchés par deux publics ? |

En réserve : l'oasis à préserver, un point d'eau que la tour entoure ou enjambe.

## 9. Proposé, à confirmer

Points que l'interview n'a pas tranchés. Sans avis contraire, ils sont réalisés ainsi.

1. Le gabarit du désert (80 × 60, 4 sous-sols) et tous les chiffres.
2. Les horaires précis, et des bureaux qui ferment l'après-midi.
3. Une fondation compte pour toute la tour, et non pour ce qui se trouve juste au-dessus : plus simple à comprendre.
4. La climatisation tombe en panne.
5. Les réglages exigeants de la ville, de la mer et de la montagne.
6. La marque dorée reste acquise même si une partie suivante est jouée en détendue.
7. L'ordre des trois lieux suivants.

## 10. Risques

| Risque | Réponse |
|---|---|
| Le joueur ne voit rien avant la fin | Contrôle de l'étape 3 : les robots doivent bâtir autrement qu'ailleurs, et ignorer la chaleur doit coûter cher |
| Trop de contraintes au début : tout est brûlant dans une petite tour, et l'argent manque | Le premier étage bâti met celui du dessous à l'abri du toit. Critère : 2e étoile au plus 5 jours plus tard qu'en ville |
| La vague du soir sature les ascenseurs quoi qu'on fasse | Étaler les entrées avant de toucher aux ascenseurs |
| Des clients encore là à minuit faussent les comptes du jour | Dernière entrée calculée sur la durée de visite la plus longue, vérifiée par un test |
| Le mode exigeant double l'équilibrage | Il ne change que les huit règles de la section 4 ; une graine par combinaison pendant le réglage, cinq pour valider |
