# Spec de la refonte : dessin, interface, téléphone

À valider avant le développement. Complète [SPEC.md](SPEC.md), qui reste la référence pour les règles du jeu. Choix, défauts connus et détails : [REFONTE.md](REFONTE.md).

## 1. But

Une tour qui reste lisible à 80 étages, un ton adulte, une interface qui a du caractère, et une partie complète jouable au téléphone, en portrait, à une main.

**Ce qui ne change pas :** les règles, les prix, l'équilibrage, les textes des histoires, les trois lieux, les sauvegardes. Une partie commencée aujourd'hui doit se charger dans la nouvelle version.

## 2. Style retenu

| Sujet | Choix | Référence |
|---|---|---|
| Grain | Pixel art net, 64 pixels d'art par étage, 32 par case, le même partout | `maquettes/scene-a/` |
| Décors | Ton Cinéma : pièces lanternes la nuit, soleil franc à midi, une matière par usage, bleu réservé à l'extérieur | `maquettes/decor-2/`, `maquettes/scene-a/` |
| Personnages | « Silhouette » : 29 adultes, 5 enfants, 35 gestes animés | `maquettes/gens-silhouette/` |
| Interface | Palace, lettres gravées : noyer, papier, cuir prune, grandes valeurs | `maquettes/interface-finale/`, assemblé avec les personnages dans `maquettes/finale/` |
| Alertes | Rouge à filet ivoire, une forme et un nom par problème | tableau de clés de `interface-finale` |

## 3. Vue de la tour

- **De près :** pièces détaillées, chacun à sa place, occupé à quelque chose. Personne ne partage une place. L'humeur se lit dans la posture.
- **De loin :** la santé d'abord. Les pièces deviennent des aplats, les problèmes ressortent, regroupés avec un nombre.
- **Zoom :** de la tour entière au gros plan, sur tous les écrans. Molette, pincement, bouton « Tour entière ». Les pixels restent nets aux niveaux de jeu.
- **Repères :** numéros d'étage, halls tous les 15 étages, plan de la tour, flèche et distance vers un problème hors de l'écran.
- **Lumière :** aube, jour, soir, nuit. Chaque pièce s'allume et s'éteint selon ses occupants.

## 4. Interface

- **Ordinateur :** barre de 44 px en haut, carte refermable à droite, bouton « Construire » flottant en bas à droite, qui ouvre le plateau de construction. La tour garde au moins 88 % de l'écran au repos. Écran minimal : 1280 × 720.
- **Téléphone :** portrait d'abord, paysage utilisable. Construire au centre, sous le pouce. Toucher la vitesse met en pause, l'appui long propose ×1, ×3, ×6. La tour garde au moins 62 % de l'écran au repos.
- **Gestes au doigt :** glisser pour se déplacer, pincer pour zoomer, toucher pour choisir. Pour construire : poser le fantôme, l'ajuster avec les flèches, confirmer. Rien ne se construit par accident en se déplaçant.
- **Demandes :** repliées avec un compteur ; un incident reste visible en permanence.
- **Problèmes**, dans la barre et seulement quand il y en a : panne (aussi fuite d'eau, coupure, livraison en retard), attente (aussi affluence), bruit, saleté (aussi inspection). L'objet perdu, sans étage, marque le compteur des demandes.
- **Choix de politique :** on choisit une carte, puis on confirme, car il est définitif. Aujourd'hui, le premier clic suffit.
- Texte d'au moins 14 px, cibles d'au moins 44 px au doigt et 32 px à la souris, contraste 4,5:1, clavier complet, animations réductibles.

## 5. Ce qui reste à dessiner sans maquette

Fait en autonomie, dans le même style. Tu les jugeras à la fin.

- **8 pièces :** siège d'entreprise, coworking, galerie, centre de conférences, médiathèque, salle de spectacle, siège mondial, opéra.
- **2 lieux :** bord de mer et montagne, avec leur lumière, leur météo et leurs matières.
- Les dix personnages des histoires, les états sale, fermé et en travaux, l'aube et le soir.

## 6. Son

La musique garde son calme, mais chaque lieu a un morceau de 2 à 3 minutes en plusieurs parties, sans boucle audible, avec des variantes selon l'heure et des silences.

## 7. Technique

- Les dessins restent produits par du code. Ils sont peints une fois à la construction du jeu et livrés en planches d'images, pas dessinés sur le téléphone.
- Chaque pièce a quatre états peints (jour et nuit, occupée et vide), avec un fondu ; les gens sont teintés par la lumière de leur pièce, d'un quart au plus.
- Places, gestes et animations ne concernent que l'affichage : ils ne changent aucun résultat de la simulation.
- Polices livrées avec le jeu, aucun appel à un service extérieur.

## 8. Étapes et critères

| Étape | Contenu | Terminée quand |
|---|---|---|
| **R1 Tour** | Décors, lumière, zoom, vue de loin, centre-ville | Tour 5★ réelle : 60 images/s à ×1 et ×6, travail ≤ 8 ms au 95e centile ; tour entière visible à 390 × 844 et 1280 × 720 |
| **R2 Habitants** | Personnages, places, gestes, humeurs | 2 000 personnes visibles aux mêmes seuils ; aucune place partagée ; jamais deux fois le même corps dans une pièce |
| **R3 Interface** | Palace sur tous les écrans, ordinateur | Toutes les fonctions actuelles présentes ; partie jouée de 1★ à l'inauguration |
| **R4 Téléphone** | Gestes, écrans, paysage | Partie de 1★ à 3★ jouée au doigt à 390 × 844 ; 60 images/s avec un processeur bridé 4 fois ; premier chargement ≤ 10 Mo |
| **R5 Reste** | 8 pièces, 2 lieux, histoires, musique | 9 combinaisons lieu et vocation achevables ; captures des 3 lieux à 4 heures du jour, relues |
| **R6 Passe finale** | Toute la liste de `REFONTE.md`, puis chasse aux défauts écran par écran | Liste vide ; aucune erreur en console sur une partie complète ; tests, bots et bancs réussis |

À chaque étape, les tests existants et les critères d'équilibrage de la section 10 de `SPEC.md` doivent toujours passer. Une sauvegarde de la version actuelle est rechargée à chaque fois.

## 9. Autonomie et mise en ligne

- Je décide seul des détails et je les note dans `DECISIONS.md`. Je ne m'arrête que si un choix de ce document se révèle impossible.
- **La version en ligne reste l'ancienne jusqu'à la fin de R6.** La nouvelle est publiée à part, à l'adresse `https://darkein.github.io/simtower/apercu/`, après chaque étape : tu peux la suivre et l'essayer sur ton téléphone.
- À la fin, la nouvelle remplace l'ancienne, après ton essai.

## 10. Risques

| Risque | Parade |
|---|---|
| Fluidité sur un vrai téléphone, non mesurable ici | Aperçu en ligne dès R1 ; densité d'affichage réduite si besoin |
| Pièces et lieux sans maquette, donc jamais vus par toi | Captures à chaque étape, corrections possibles avant la fin |
| Rouge des alertes proche de celui des cafés | Filet ivoire, forme et nom ; à revoir en jeu |
| Finesse perdue sur un écran ordinaire | Même grain partout, vérifié aussi à densité 1 |
