# Premiers retours après la refonte

Retour du propriétaire, joué sur Galaxy S23 : « Sur mobile l'interface prend un peu trop de place. Et ce serait bien de pouvoir installer le jeu. Et d'enregistrer automatiquement et reprendre où on en était. L'idée d'Odette est une bonne idée, mais il n'y a qu'une quête. Il faudrait qu'elle guide beaucoup plus, au moins au début. Et visuellement on ne voit pas quand une quête est réussie. Enfin, j'aimerais pouvoir modifier la taille d'un ascenseur en glissant le haut ou le bas, comme le jeu originel. »

Le style Palace, les personnages et les règles d'équilibrage ne changent pas. Autonomie complète jusqu'à la publication.

## 1. Odette

Cause constatée : la partie démarre en pause ; une étape réussie en pause disparaît, et la suivante ne s'ouvre qu'à la prochaine vérification, quand le temps repart. Sa carte s'efface sans un mot.

- Une étape d'Odette se valide et la suivante s'ouvre **tout de suite**, même en pause.
- Un parcours de 12 à 15 étapes, du terrain vide à la 2e étoile puis au choix de la première politique. Chaque étape apprend une seule chose, dans l'ordre où le joueur en a besoin : ascenseur, locataires, faire passer le temps et voir arriver les gens, café, propreté, lire une fiche et un avis, étirer l'ascenseur vers le haut, ajouter une cabine quand on attend, hôtel, bruit entre voisins, prix, demandes des habitants, objectifs de l'étoile, politique.
- Chaque étape dit **quoi** faire, **pourquoi**, et montre **où** : le bouton ou l'endroit concerné est mis en valeur, dans l'interface et dans la tour. La progression se voit (« 1 bureau sur 3 »).
- Le joueur peut passer une étape ou arrêter le guide, et le reprendre depuis le menu.
- Ensuite, Odette revient une seule fois par nouveauté : première panne, première pièce sale, première file trop longue, découvert, première politique, tempête, saison, premier grand projet.
- Gains totaux du parcours : 90 000 € au plus. Les bots jouent sans tutoriel : l'équilibrage ne bouge pas.
- Les parties enregistrées par la version en ligne se chargent toujours, guide fini ou en cours.

## 2. Réussites visibles

- Une demande, une envie ou une étape réussie se fête : la carte reçoit un tampon « Réussi », le gain s'envole vers l'argent, qui compte jusqu'à son nouveau montant, un son dédié, et l'endroit concerné brille un instant dans la tour. 2 à 3 secondes, sans bloquer le jeu, plusieurs réussites à la suite restent lisibles.
- Une étoile gagnée et un grand projet méritent plus : un vrai moment, court et refermable.
- Une demande expirée se distingue d'une réussie. Le panneau des demandes garde les dernières réussies et expirées.
- Mouvement réduit : mêmes informations sans animation.

## 3. Étirer un ascenseur

- À la souris : saisir le haut ou le bas d'un ascenseur et glisser. Le curseur et une poignée l'annoncent au survol. Le prix ou le remboursement s'affiche en direct ; au lâcher, c'est fait.
- Au doigt : toucher l'ascenseur affiche deux poignées, qu'on glisse. Déplacer la vue ne saisit jamais un ascenseur par accident.
- On peut agrandir **et raccourcir**, dans les limites actuelles (hauteur maximale, obstacles, halls pour l'express, argent). Raccourcir rend la moitié du prix de base des étages retirés, comme une démolition. Les passagers en trop descendent proprement. Un avertissement dit combien de pièces ne seraient plus desservies.
- La vue suit quand on approche du bord. « Défaire » annule le geste, au même montant. Au clavier : les boutons de la fiche.
- Mêmes gestes pour un ascenseur en cours de pose.

## 4. Téléphone plus aéré

Mesuré à 360 × 645 (S23 dans Chrome) : la tour occupe environ 62 % de l'écran au repos. Objectif : **78 % au moins**, 82 % une fois le jeu installé.

- En-tête sur une ligne fine : heure, argent, réputation ; le reste (jour, gain par jour, objectif) au toucher.
- Barre du bas plus basse, « Construire » moins large, sans perdre les 44 px de cible.
- Réglette d'étages étroite et transparente, posée sur le décor. Plan de la tour réduit à un bouton ; il s'ouvre au toucher.
- Rien ne s'affiche quand tout va bien : pas de clé, pas de rangée « Défaire / En pause ». Une clé en cas de problème, petite.
- Fiches courtes d'abord, qui laissent voir au moins 55 % de l'écran ; tiroir de construction en une seule rangée de cartes basses. La carte d'Odette tient en deux lignes et se déplie.
- Texte d'au moins 14 px, contraste 4,5:1, paysage compris.

## 5. Installer, enregistrer, reprendre

- Le jeu s'installe (Android, ordinateur ; iPhone avec une explication), avec une icône dessinée dans le style du jeu, en plein écran, et se lance **sans connexion**.
- Un bouton « Installer le jeu » sur l'accueil et dans le menu, seulement quand c'est possible.
- Une nouvelle version s'installe seule et propose « Mettre à jour » ; jamais de version bloquée en cache, jamais de partie perdue. L'aperçu `/apercu/` reste indépendant.
- Enregistrement automatique après chaque action, toutes les 30 secondes de jeu et en quittant la page, sans saccade. Stockage demandé comme durable.
- À l'ouverture, on se retrouve **directement dans sa partie**, au même endroit de la tour et au même zoom, en pause, avec un bouton pour reprendre. L'accueil reste accessible par le menu.

## 6. Placement des textes

Demandé après coup : « vérifie aussi le placement des textes, surtout sur mobile, que les margin et padding soient bien respectés. Tu pourras revoir les tailles et placement de texte si besoin ».

- Aucun texte coupé, qui déborde de son cadre, qui en touche le bord ou qui en recouvre un autre, avec les valeurs les plus longues du jeu (argent à 8 chiffres, noms longs, prix négatifs).
- Un seul jeu de tailles de texte et un seul jeu d'espacements, partagés par le téléphone et l'ordinateur ; les tailles isolées disparaissent.
- Même marge intérieure des quatre côtés pour les pièces de même rôle ; textes et chiffres d'une même ligne alignés sur leur ligne de base ; textes centrés à l'œil dans les boutons.
- Vérifié à 320, 360, 393 et 412 px de large, en paysage, et sur ordinateur de 1024 à 1920 px, par un essai automatique gardé dans le projet et par lecture des images.
