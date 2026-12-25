# Retours 3 : interface desktop et micro-lags

À commencer une fois RETOURS-2 publié.

## Demandes du joueur
- L'interface desktop prend trop de place.
- Certaines infos sont trop mises en avant, comme le prix d'un local.
- Le bandeau de gauche est large, chargé, mal rangé et mal aligné.
- L'échelle des étages pourrait ne faire qu'un avec la carte, sur toute la hauteur et refermable. Ou bien les numéros d'étage au fond des ascenseurs, comme dans le jeu d'origine.
- Micro-lags sur les animations, alors que le déplacement de la carte est fluide.

## État actuel, en 1600 × 960
- Bandes fixes : colonne 216 px, échelle 42 px, carte 72 px, soit 330 px (21 % de la largeur). En compact : 200 + 38 + 72 = 310 px, soit 24 % en 1280.
- Tiroir Construire : environ 370 px, soit 39 % de la hauteur.
- Les étages sont écrits deux fois : échelle à gauche, repères de la carte à droite.
- La colonne garde un grand cadre pour dire « Tout est calme ».

## Choix proposés
1. **Étages dans les gaines d'ascenseur**, comme le jeu d'origine. L'échelle de gauche disparaît. À prévoir : un repère au bord de la tour pour les étages sans ascenseur à l'écran.
2. **Carte sur toute la hauteur**, avec ses numéros d'étage, refermable d'un clic ou d'une touche. Le choix est gardé d'une partie à l'autre.
3. **Colonne de gauche remplacée par une barre fine en haut** : heure, jour, vitesse, argent, réputation, étoiles, puis Construire, Demandes, Avis, Vue, Bilan, Menu. Les objectifs s'ouvrent depuis les étoiles. Les problèmes n'apparaissent que s'il y en a.
4. **Tiroir Construire plus bas** : image à côté du nom, prix à la taille du texte courant, demande et places sur une ligne.
5. Même règle dans les fiches : un seul grand chiffre par panneau.

Objectif : moins de 8 % de la largeur en bandes fixes carte ouverte, 0 % carte fermée ; tiroir sous 20 % de la hauteur. Montrer une image au joueur avant de développer.

## Micro-lags : piste à mesurer
Lu dans le code, pas encore mesuré. `src/main.ts` calcule l'avancement des mouvements depuis l'heure de **réception** du dernier calcul (`tickReceivedAt`), borné à 1. Un calcul en retard fige les personnages et les cabines, un calcul en avance les fait sauter. La caméra ne dépend pas de ces calculs, donc elle reste fluide.

- Les mesures actuelles ne regardent que la durée des images : elles ne peuvent pas voir ce défaut. Mesurer d'abord la régularité du déplacement d'une cabine, image par image, à ×1, ×3 et ×6.
- Correction envisagée : une horloge d'affichage régulière, un peu en retard sur le calcul.
- Autres suspects : la carte redessinée chaque seconde, l'état envoyé toutes les 250 ms.
