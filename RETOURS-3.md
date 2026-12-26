# Retours 3 : interface desktop et micro-lags

Terminé. Mesures et limites dans [PROGRESS.md](PROGRESS.md), choix dans [DECISIONS.md](DECISIONS.md).

## Demandes du joueur
- L'interface desktop prend trop de place.
- Certaines infos sont trop mises en avant, comme le prix d'un local.
- Le bandeau de gauche est large, chargé, mal rangé et mal aligné.
- L'échelle des étages pourrait ne faire qu'un avec la carte, sur toute la hauteur et refermable. Ou bien les numéros d'étage au fond des ascenseurs, comme dans le jeu d'origine.
- Micro-lags sur les animations, alors que le déplacement de la carte est fluide.

## Avant, en 1600 × 960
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

Objectif : moins de 8 % de la largeur en bandes fixes carte ouverte, 0 % carte fermée ; tiroir sous 20 % de la hauteur.

## Choix du joueur, sur images
- La barre du haut, avec la carte étroite de l'autre version à droite.
- Numéros d'étage moins visibles au fond des ascenseurs ; une cabine peut les cacher.
- Bouton « Construire » flottant en bas à droite, pour éviter les allers-retours de la souris.
- Mobile : quand Odette demande un café, toucher « Circulation » renvoyait au café.

## Micro-lags : cause
L'avancement des mouvements partait de l'heure de réception du dernier calcul. À ×6, un calcul attendu toutes les 41,7 ms arrive après 28 à 55 ms : cabines et personnages ralentissaient, puis sautaient. L'écran suit maintenant une horloge régulière, un peu en retard (`src/render/playback.ts`), mesurée par `npm run bench:motion`.
