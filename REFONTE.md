# Refonte visuelle et mobile : notes de travail

Statut : développée, contrôlée et publiée le 24 décembre 2026. Cahier des charges des maquettes : [maquettes/BRIEF.md](maquettes/BRIEF.md).

## Choix du propriétaire

- Technique : pixel fin (un étage = 64 pixels d'art). Écartés : « affiche » et « ligne claire ».
- Ton : adulte. Cinéma est la référence, surtout de nuit ; netteté de PC 90 et dessin d'Architecte ; personnages colorés ; le bleu n'est pas partout. Fusion dans `maquettes/fusion/`, en attente de validation.
- Personnages : façon « Silhouette », telle quelle (`maquettes/traits-silhouette/`) : 46 pixels d'art debout, même grain que les pièces, grands aplats, deux tons par vêtement, liseré côté lampe, visage presque sans traits. L'humeur se lit dans la posture ou par un signe. Écartés : grain doublé, Modelé, Aventure. Décors : `maquettes/scene-a/`.
- De loin : la santé de la tour d'abord ; dézoom jusqu'à la tour entière.
- Ordinateur : colonne à gauche, toujours visible, la tour garde environ 80 % de l'écran.
- Téléphone : portrait, à une main. Gestes directs proposés (à confirmer) : construire, problème suivant, vitesse ; tour entière en pinçant ou en touchant le mini-plan.
- Interface : l'organisation des écrans de `maquettes/interface-bureau/` et `maquettes/interface-mobile/` est acceptée. Refusé : l'aspect métal. Autres habillages en cours dans `maquettes/habillage-*/`.
- Interface : Palace, variante A « Lettres gravées » (`maquettes/habillage-palace-2/`, `planche-a.png`) : noyer, papier, cuir prune pour la barre du bas, lettres d'imprimerie, grandes valeurs, tableau de clés à quatre crochets avec le nom de chaque problème (panne, attente, bruit, saleté), alertes rouges à filet ivoire, aucun cordon à travers l'écran.
- Fluidité : pièces peintes d'avance (éteinte, allumée) avec fondu, gens teintés par pièce ; 60 images/s dans Chrome sur M4, à confirmer sur un vrai téléphone (`maquettes/essai-lumiere/`).

## Personnages : à finir au développement

**À revoir avant de démarrer :** l'effet « égyptien » (tête de profil sur un buste de face). Direction choisie : le dessin des personnages de `maquettes/gens-essais/planche-1.png` (têtes, proportions, yeux nets), avec les poses des planches 2 (vrai profil) et 4 (naturel). Aucune bouche : elle paraît ouverte. Pas de têtes rondes ni de corps élargis. Un seul dessinateur pour toute la distribution. En cours : `planche-5.png`.

Base : `maquettes/gens-silhouette/` (29 adultes, 5 enfants, 35 gestes, 139 images, places nommées par pièce ; format en tête de `gens.js`).

- [x] Garder la tenue et les objets de chacun en marchant et assis (canne, mallette, manteau long, robe).
- [x] Sosies : la peintre et le trench rouge reviennent trop ; jamais deux fois le même corps dans une pièce, ni dans les pièces voisines.
- [x] Dormeurs tous identiques, même couverture jaune : varier têtes, couvertures et positions.
- [x] Places nommées pour tous les plans de chambre et de suite, le spa, le palace et les services.
- [x] Changements de place réguliers, humeur visible assis comme debout, personne en fauteuil présente dans la tour.
- [ ] File d'attente et cafés pleins : moins de gens masqués.

## Passe finale : bugs graphiques, cohérence, lisibilité

À faire une fois la nouvelle direction en place, sur les trois lieux, de jour et de nuit, de 1★ à 5★, ordinateur et téléphone.

Déjà repérés :
- [x] Véhicules coupés par le bas de la tour : toute la rue est dessinée derrière elle (`src/main.ts:34`), alors que le toit des voitures dépasse la ligne du sol. La chaussée et les véhicules doivent passer devant.
- [x] Voies mélangées : les véhicules s'empilent dans l'ordre de création, une voiture de la voie du fond peut passer devant celle du premier plan (`src/render/placeView.ts`, `showGround`).
- [x] La pluie et la neige tombent aussi dans les pièces : elles sont dessinées par-dessus toute la tour (`src/main.ts:33`).
- [x] « Il faudrait 1 boutiques en tout » : pluriel fautif quand la quantité vaut 1, sur toutes les demandes chiffrées (`src/data/requestTexts.ts`).
- [x] Enseigne « CAFE » sans accent.
- [x] Barre haute mal alignée : le libellé « Vue » au-dessus de la liste la décale vers le bas par rapport aux vitesses, à « Bilan » et à « Menu », et les blocs du haut n'ont pas la même ligne de base (`src/ui/TopBar.vue`).
- [x] Objectif « Réputation 3,5 / 3,0 » : écrit comme une fraction, il donne une valeur au-dessus du maximum alors que 3,0 est un minimum à atteindre. Distinguer les seuils (« 3,5, il faut 3,0 ») des quantités à atteindre (« 0 sur 150 ») ; même problème pour la note de l'hôtel, l'humeur et les clients (`conditionText`, `src/data/texts.ts`).
- [x] La réputation apparaît deux fois côte à côte, sous les étoiles et dans les objectifs. Et elle affiche 3,5 avant le premier avis : montrer « pas encore d'avis ».
- [x] La nuit, les enseignes jaunes du décor semblent posées sur le toit du hall : le fond et la tour se confondent.
- [x] Barre de construction : cartes coupées au bord droit sans indiquer qu'on peut faire défiler.
- [x] Le panneau des demandes ne peut pas être caché : replié par défaut avec un compteur, ouvert à la demande, et l'état retenu d'une partie à l'autre. Un incident doit rester visible même panneau fermé (`src/ui/Feed.vue`).
- [x] Dézoom insuffisant, surtout sur petit écran : le zoom s'arrête à ×1 (`ZOOMS`, `src/render/camera.ts`), soit 24 cases sur 56 et 26 étages sur 90 sur un téléphone de 390 × 844. Pouvoir dézoomer jusqu'à la tour entière sur tout écran, par pincement continu, avec un geste ou un bouton « toute la tour ».
- [x] Vie dans les pièces : les gens restent figés une fois arrivés. Leur donner des activités selon la pièce (taper au clavier, servir, manger, peindre, regarder un rayon, discuter), des allers-retours, des changements de place, et des poses assises ou debout.
- [x] Gens empilés : `destinationX` (`src/sim/traffic.ts`) calcule la position d'après le numéro de la personne, sans regarder si la place est prise ; dans un bureau ou un café, seules 4 positions sortent. Mesuré un lundi midi : bureaux de 6 personnes sur 3 ou 4 positions, un café de 9 sur 4. Prévoir assez de places distinctes (sièges, comptoir, debout, second rang en profondeur) et les attribuer sans doublon ; au-delà, afficher un groupe lisible.
- [x] Musique trop courte et répétitive : 4 accords et une seule mélodie, soit 13 s en ville, 10 s à la mer, 11 s à la montagne. Garder l'ambiance calme, qui plaît ; plusieurs parties qui s'enchaînent sur 2 à 3 min sans boucle audible, des variantes selon l'heure et le remplissage de la tour, et des silences (`SONGS` et `scheduleMusic`, `src/audio/sound.ts`).
- [x] Retirer une cabine ne rendait rien : la moitié du prix de base est rendue, comme pour une démolition, et le panneau affiche les deux montants.

- [x] Essai du propriétaire sur Galaxy S23 : très fluide. « Au début le jeu n'affiche pas grand-chose » : écran noir de 4 à 5 s pendant le chargement, puis un hall coupé et une carte d'Odette trop grande. Écran d'attente immédiat, vue de départ plus large, carte plus compacte.

Accord donné d'avance par le propriétaire pour remplacer l'ancienne version en ligne, une fois la passe finale contrôlée.

## Reste ouvert, sans gravité

- [ ] La vue de loin n'a ni toit ni antenne.
- [ ] Une personne qui traverse une gaine sans arrêt paraît debout dans le noir.
- [ ] Les bureaux d'un même étage reprennent le même plan une fois sur deux.
- [ ] Au téléphone, on peut pousser la tour entière hors de l'écran.
- [ ] En paysage, le cadre du premier ascenseur est coupé par l'en-tête.
- [ ] Fermer brutalement la page perd le temps joué depuis la dernière action ou minuit.

À contrôler écran par écran : ordre des plans (façade, toits, escaliers, cabines, gens, sélection), alignement des pièces de 3 étages, panneaux qui se chevauchent, textes coupés, contrastes, états vides, fermés, sales et de nuit.
