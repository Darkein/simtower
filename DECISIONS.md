# Décisions prises hors spec

## M0

| Sujet | Décision | Raison |
|---|---|---|
| Itinéraires | Recalculés à chaque correspondance, sans jamais allonger le nombre de trajets restants | Figés au départ, ils envoyaient tout le monde vers la même gaine : 32 min d'attente moyenne, 8 après |
| Choix d'une gaine | Selon l'attente totale de la gaine, pas seulement celle de l'étage | Des gaines voisines restaient vides |
| Appels oubliés | Une cabine vide sert d'abord l'appel le plus ancien s'il attend depuis plus de 10 min | Aux heures de pointe, les cabines se remplissaient en haut et passaient pleines devant les étages du bas (235 min d'attente au pire, 73 après) |
| Priorité montée / descente | Fixe où les cabines libres vont attendre : étage desservi le plus bas ou le plus haut. « Équilibré » : elles restent sur place | La spec ne précise pas l'effet du réglage |
| Escaliers | Chaque volée compte comme un trajet, 3 au plus au total avec les ascenseurs | Une seule règle couvre les 2 correspondances et les 3 volées |
| Correspondance entre ascenseurs | Uniquement à un étage qui possède un hall ; libre avec un escalier | Interprétation du rôle du hall |
| Tour de test | 140 cases × 60 étages, hors gabarit des lieux | Aucun lieu ne loge 10 000 personnes |
| Capacité | 12 000 personnes et 512 gaines par défaut ; réglable, validé jusqu'à 20 000 personnes | Marge sur les 10 000 visées |
| Vue 3 | Pas encore installé | M0 n'a qu'une ligne d'informations, les panneaux arrivent en M1 |
| Horaires et visiteurs | Provisoires, dans `src/sim/schedule.ts` ; visiteurs ajoutés par la commande `addVisitors` | Remplacés en M1 par la demande de la section 5 |
| Démolition | Absente | Prévue en M1 avec l'économie |

## M1

| Sujet | Décision | Raison |
|---|---|---|
| Coûts de construction | Environ 40 % sous la spec : bureau 24 000 €, appartement 22 000 €, chambre 18 000 €, café 28 000 €, dalle 300 € par case | Aux prix de la spec, le bot n'avait la 2e étoile qu'au jour 57 ; il l'a maintenant vers le jour 10 à 15 |
| Délai entre deux demandes identiques | 4 jours au lieu de 10 | Il n'y a que 5 modèles de demandes en M1 |
| Envies collectives (section 6) | Reportées | Absentes de la ligne M1 de la spec |
| Humeur des résidents | Bilan chaque soir à 22 h, un avis par cycle au plus | Ceux qui ne sortent jamais n'avaient pas d'humeur |
| Locataires injoignables | Ils partent le lendemain | Sinon une pièce coupée des ascenseurs payait toujours |
| Pose à la souris | L'objet glisse de 2 cases au plus vers une place libre | Un ascenseur tracé contre le hall était refusé pour une case |
| Ascenseur neuf | 2 cabines | Une seule sature dès les premiers bureaux |
| Conseil d'ascenseur | Rejoue la journée suivante avec chaque réglage et compare | Le gain annoncé est mesuré, pas estimé |
| Nom du jeu | « Gratte-ciel », provisoire | À choisir par le propriétaire |
| TypeScript | Version 6 au lieu de 7 | `vue-tsc` ne fonctionne pas avec la 7 |
| Parties automatisées | Les gestes clés à la souris, le reste joué par le bot dans le même navigateur | Une partie entière à la souris n'apporterait que de la lenteur |

## M2 à M5

| Sujet | Décision | Raison |
|---|---|---|
| Arrêt 1 | Levé | Le propriétaire a demandé de continuer en autonomie |
| Mise en ligne | Dépôt public `Darkein/simtower` et GitHub Pages | Demande du propriétaire, prioritaire sur la règle « ne rien publier » de la spec |
| Mise en ligne automatique | À chaque changement de `main`, après les tests, avec le même script que la mise en ligne à la main | La branche `gh-pages` et l'aperçu restent comme avant, sans réglage à changer sur GitHub |
| Largeur du centre-ville | 56 cases au lieu de 48 | À 48, la tour pleine plafonnait à 2 374 personnes, sous les 2 500 de la 5e étoile. Passée depuis à 64, voir plus bas |
| Prix des travaux | +25 %, +80 %, +155 %, +200 % de la 2e à la 5e étoile | Sans cela, les parties finissaient vers le jour 90, et l'argent débordait dès la 4e étoile |
| Vocation de prédilection | Les pièces d'une vocation rapportent 25 % de plus dans « son » lieu : affaires en ville, tourisme à la mer, culture à la montagne | La vocation la plus rapide ne changeait de lieu en lieu que par hasard |
| Prix du grand projet | 1 600 000 € avant majoration, au lieu de 3 000 000 € | Au-delà, le joueur attendait 12 jours sans rien d'utile à faire |
| Humeur exigée des cadres | 66 au lieu de 75 | Dans une tour de 60 étages, leurs trajets plafonnent l'humeur vers 68 |
| Grand projet | Demande les trois politiques choisies | Une politique manquante laissait un projet sans ses pièces |
| Trajets courts | 30 min au lieu de 15 ; 5 min d'attente tolérées par ascenseur pris | Avec un express et une correspondance, 15 min sont hors d'atteinte |
| Appels d'ascenseur | La cabine la plus proche répond, l'attente est estimée selon le sens demandé | Une cabine lointaine réservait l'appel |
| Cafés et restaurants | 35 % des places gardées aux gens de la tour | Les visiteurs prenaient tout, les cadres partaient déjeuner loin |
| Public d'un logement | Choisi quand il est vide, selon ce qui manque le plus | Évite un réglage de plus pour le joueur |
| Demandes | S'il n'y en a aucune, une nouvelle arrive dès 7 h | Une partie restait 1,6 jour sans rien proposer |
| Lieux | Ouverts selon le nombre de tours achevées sur ce navigateur | Interprétation la plus simple de la spec |
| Palettes | 16 rôles de couleur par lieu, mêmes noms partout | Les mêmes sprites prennent les teintes du lieu |

## Refonte (voir SPEC-REFONTE.md)

| Sujet | Décision | Raison |
|---|---|---|
| Dessins | Peints par `tools/art/` avant la livraison, en planches de 2048 × 2048 au plus | Rien à dessiner au démarrage, mémoire limitée sur téléphone |
| Lumière | Quatre états par pièce, fondus entre eux ; les gens sont teintés, d'un quart au plus | Même vitesse qu'une couche de lumière, et les ombres peintes sont gardées |
| Vitres | Des trous : le ciel et la ville sont peints derrière la tour | La lumière change toute la journée sans repeindre les pièces |
| Places et gestes | Choisis par l'affichage seul | Aucun résultat de la simulation ne change |
| Musique | Un morceau de 6 parties par lieu, ordre et ton changés à chaque écoute, 20 à 60 s de silence entre deux | La boucle durait 10 à 13 s |
| Polices | Trois polices libres livrées entières, 436 Ko | Aucun appel extérieur ; aucun outil de réduction installé |
| Aperçu | Publié sous `/apercu`, à côté de l'ancienne version | Essai sur téléphone sans toucher au jeu en ligne |

## Installer, enregistrer, reprendre (voir RETOURS-1.md)

| Sujet | Décision | Raison |
|---|---|---|
| Mise en cache | Tous les fichiers portent leur empreinte ou sont vérifiés par SHA-256 avant usage ; un cache par version et par dossier (`tools/pwa/`) | Une mise à jour ne mélange jamais deux versions |
| Aperçu | Ses parties, ses réglages et son cache sont à part, et il s'appelle « Aperçu » une fois installé | Même origine que le jeu : ils partageaient jusque-là les sauvegardes |
| Enregistrement automatique | Copié et écrit par le worker, 1 s après une action, toutes les 30 s de jeu et en quittant la page (qui attend alors 0,15 s) | Aucune image perdue sur la tour 5 étoiles |
| Ouverture | L'accueil d'abord, puis « Continuer » : même vue, même vitesse, en pause. Bâtir ou charger une autre tour y demande confirmation si une partie est en cours | Demandé par le propriétaire ; remplace l'ouverture directe dans la partie (RETOURS-1.md, §5) |
| Jeu caché | Autre onglet, autre application, écran verrouillé : le temps et la musique s'arrêtent, et « Reprendre » repart à la même vitesse. Une fenêtre encore visible continue de tourner | Demandé par le propriétaire : des événements arrivaient en son absence |
| Numéro de version | Le nombre de commits, tout en bas du menu | Augmente seul et désigne un commit précis |
| Plusieurs onglets | Le dernier ouvert joue ; les autres sont couverts d'un message et rien ne s'y joue avant « Reprendre ici ». À égalité, un nombre tiré au sort tranche | Un onglet qui n'enregistre plus ne doit pas laisser jouer |
| « Partie précédente » | Une partie de moins d'un jour n'y remplace pas une tour plus avancée | Deux essais à la suite effaçaient la vraie tour |
| Partie qui ne s'ouvre plus | Rangée dans « Partie abîmée », jamais effacée | Une version corrigée pourra peut-être l'ouvrir |

## Guide d'Odette et réussites (voir RETOURS-1.md, `src/ui/guide/README.md`)

| Sujet | Décision | Raison |
|---|---|---|
| Parcours | 15 étapes dans la simulation (`src/sim/guide.ts`), 90 000 € en tout, vérifiées après chaque commande et toutes les 5 minutes de jeu | Une étape passe même en pause, et la sauvegarde la garde |
| Étapes à regarder | Fiche, avis, vue du bruit et demandes : l'interface les signale à la fermeture, ou après 4 s de lecture | Fermer aussitôt ce que le joueur vient d'ouvrir l'empêcherait de lire |
| Anciennes parties | Les 3 anciennes demandes deviennent les étapes 1, 2 et 3 du guide ; un guide déjà fini reste arrêté, à reprendre dans le menu à l'étape 6 | Même total de gains, et rien ne change pour qui a déjà appris |
| Débuts calmes | Aucune demande ni envie avant l'étape qui les explique, 3 jours au plus | Une chose à la fois |
| « Défaire » et le guide | L'étape passée grâce à la construction revient, et son gain est repris | Refaire paie de nouveau : jamais deux gains, jamais une carte qui ment |
| Étape de l'ascenseur | Ne se passe pas ; elle revient sans gain si l'ascenseur est démoli | Rien ne marche sans ascenseur ; on peut toujours arrêter le guide |
| Pièce hors d'atteinte | Odette dit d'étirer l'ascenseur jusqu'à elle, et la pose prévient | Le joueur payait une pièce inutile sans savoir pourquoi |
| Après une construction demandée | L'outil est rangé, et la vue du bruit se referme une fois l'étape réussie | Le tiroir cachait l'étape suivante et reproposait la même pièce |
| Demande satisfaite en pause | Annoncée tout de suite, payée et fêtée quand le temps repart | « Défaire » rendrait sinon le prix en gardant le gain |
| Vers la 2e étoile | Odette nomme la pièce qui apporte le plus de monde pour son prix, tant qu'il reste 40 000 € ensuite ; sinon elle fait passer le temps | En la suivant : 2e étoile entre le jour 4 et le jour 8 |

## Ascenseurs étirés et téléphone (voir RETOURS-1.md)

| Sujet | Décision | Raison |
|---|---|---|
| Pièces coupées | Au lâcher, une question « Raccourcir ? » dans la tour, comme dans la fiche | 48 pièces perdues d'un geste, temps en marche |
| « Défaire » un étirement | Possible 2 heures de jeu, même quand le temps tourne ; le reste seulement en pause | On étire souvent sans mettre en pause |
| Étages retirés | Les planchers qui ne portaient que l'ascenseur partent avec lui | Il restait un mât vide, impossible à enlever |
| Prise du haut | La machinerie dessinée au-dessus de l'ascenseur se saisit aussi, à la souris | C'est elle que l'œil prend pour le haut |
| Touche de vitesse | Un appui met en pause et montre ×1, ×3, ×6 ; l'appui long les montre sans arrêter | Rien ne disait qu'on pouvait accélérer |

## Placement des textes (voir RETOURS-1.md, partie 6)

| Sujet | Décision | Raison |
|---|---|---|
| Tailles et espacements | Une seule échelle dans `src/ui/styles/tokens.css` : textes de 14, 16 et 18 px, titres de 18 à 40 px, chiffres de 20 à 62 px, espacements de 2 à 40 px. Aucune taille écrite à la main dans un composant | Chaque écran avait les siennes, et les marges ne se répondaient pas |
| Téléphone | Mêmes noms, marges plus petites : 8 px au bord de l'écran, 16 px dans une fiche (12 px sous 340 px de large) | La tour garde sa place |
| Manque de place | D'abord une lettre plus étroite, puis une taille en dessous, puis un texte plus court ; jamais sous 14 px | Un texte coupé se lit moins bien qu'un texte étroit |
| Fiche courte | Un titre de 21 px, 18 px à 320 px de large, et rien qui défile | Le prix choisi était coupé en bas |
| Touche ouverte | Soulignée comme un onglet ; le laiton plein reste aux actions | « Reprendre », « Vues » et « Construire » formaient une seule barre |
| Anneau d'Odette | À 2 px de son bouton, avec un halo court | Il touchait les mots voisins |
| Essai des textes | `npm run e2e:texts` ouvre tous les écrans à 9 tailles avec les valeurs les plus longues : rien de coupé, de recouvert, de trop près du bord ou sous 14 px | L'œil ne revoit pas tous les écrans à chaque changement |

## Deuxièmes retours (voir RETOURS-2.md)

### Personnel et ménage

| Sujet | Décision | Raison |
|---|---|---|
| Agents et techniciens | De vraies personnes de la simulation, 3 agents et 2 techniciens par local, comptés ni dans la population ni dans l'humeur | Ils prennent une place dans l'ascenseur, et l'emplacement du local compte |
| Journée d'une équipe | 1 300 minutes trajets compris, 16 minutes par pièce, retour au local toutes les 8 pièces | 57 pièces par jour quand le local est proche, 32 à 44 en bas d'une tour de 80 étages |
| Choix de la pièce | Trajet partagé entre les pièces à faire sur le même étage, moins un avantage aux plus sales | Sans cela, les agents changeaient d'étage à chaque pièce |
| Heures | De 5 h à 22 h ; chambres à partir de 11 h, commerces au quart de leurs places au plus | Personne n'est dérangé |
| Coupure de courant | Les agents nettoient l'étage fermé ; une pièce inondée, inspectée ou sans livraison reste fermée pour eux | Sinon l'étage entier restait sale jusqu'au lendemain |
| Anciennes parties | Les équipes sont embauchées au premier contrôle, sans rien à faire | `grand-projet.json` reste propre avec ses locaux au sous-sol |

### Ascenseur de service

| Sujet | Décision | Raison |
|---|---|---|
| Vitesse et prix | 4 étages par minute comme l'express ; 10 000 €, 500 € par étage, 4 000 € par cabine | Au premier réglage (2 étages, prix double), une équipe de plus était toujours un meilleur achat : 110 000 € pour 13 pièces par jour, contre 54 000 € pour 28. Là où les équipes manquent, il en donne maintenant 27 à 51 pour 55 000 à 85 000 €, et l'attente du public baisse |
| Pièce desservie par lui seul | Hors d'atteinte pour le public, et la pose le dit | Les visiteurs ne le prennent jamais |
| Entretien | Aucun local technique exigé pour ses cabines, qui ne tombent pas en panne | Il ne compte pas dans la condition de la 4e étoile |

### Petites pannes et réparations

| Sujet | Décision | Raison |
|---|---|---|
| Fréquence | Environ une par jour pour 40 pièces, dès la 2e étoile ; finies seules après 2 jours | 5 ouvertes au plus chez un débutant sans local technique |
| Incident pris en main | Plus un problème : ni cadre rouge, ni clé, ni « Problème suivant ». Une clé à molette prune marque la pièce où va le technicien, une seule pour tout un étage | La tour criait « Panne » pendant que la demande disait « Réparation en cours » |
| Payer l'urgence | 20 minutes au lieu de 60, et refusé une fois le technicien au travail | Payer ne faisait rien gagner, ou allongeait la panne |

### Places dans les locaux

| Sujet | Décision | Raison |
|---|---|---|
| Places | Une place est retenue dès le départ du client ; la fiche dit combien sont « en route » | Un café paraissait à moitié vide tout en refusant du monde |
| Complet | Un autre local du même genre, sinon le client repart avec une humeur de −10 et parfois un avis | 0,1 à 4,5 % de refus selon les locaux dans les parties jouées par les robots |

### Décor et zoom

| Sujet | Décision | Raison |
|---|---|---|
| Horloge du décor | Un temps à part, qui s'additionne à la vitesse du jeu et l'atteint en moins d'une demi-seconde ; pluie, neige et oiseaux n'accélèrent que de 1,7 fois à ×6 | Rien ne saute quand la vitesse change |
| Palier de plus | Un demi-pixel d'écran par pixel de dessin, sur téléphone à écran dense seulement, quand un pas net ne montre pas toute la tour | Un pixel d'écran y montre la moyenne de 2 × 2, sans scintiller |
| Tour entière | Un état de la caméra, plus une comparaison de zooms | L'interface laisse moins de place autour de la tour entière : le zoom allait et venait entre les deux tailles |
| Doigts au plus petit zoom | L'image attend un écart de 3 % avant de repartir | Elle suivait les tremblements |
| Signes des problèmes | Redessinés quand ils changent, plus à chaque état reçu, sauf de près où ils s'écartent des gens | 7 ms toutes les 0,3 s avec 1 182 pièces sales : le banc d'essai passait ou non selon la chance |
| Clés des problèmes au téléphone | Posées sur la tour, elles ne la déplacent plus ; ce que le joueur demande à voir les évite (`v-cover.lightly`) | La tour glissait de 19 px à chaque clé |

### Fiches, tiroir et annonces

| Sujet | Décision | Raison |
|---|---|---|
| Fiche tirée | Se pose sur la taille la plus proche, ou la suivante au-delà de 0,35 px par ms ; tirée par son contenu, elle se réduit mais ne se ferme pas | On ne ferme pas une fiche en lisant |
| Tour derrière une fiche tirée | Ne bouge qu'une fois la fiche posée | Elle sautait à chaque image |
| Tiroir « Construire » | Toutes les catégories dans une rangée ; l'onglet suit un point qui va d'un bord à l'autre de l'écran | La première et la dernière catégorie ont leur tour, même courtes |
| Annonce d'une demande | Une seule à la fois, 8 s, la plus pressante parle ; en haut de l'écran quand une fiche ou la carte dépliée d'Odette occupe le bas ; jamais pendant une pose | Rien ne couvre Odette ni une construction |
| Demande expirée pendant une pose | Pas de carte ; « Dernières demandes » la garde | Elle cachait le prix de l'ascenseur tiré |

### Montagnes

| Sujet | Décision | Raison |
|---|---|---|
| Massif | Relief calculé (`tools/art/places/terrain.ts`), puis éclairé et peint avant la livraison ; neige et roche selon la pente | Les triangles posés un à un ne formaient pas un massif |

## Retours 3, interface d’ordinateur

| Sujet | Décision | Raison |
|---|---|---|
| Barre du haut | 44 px, toute la largeur. Seule la largeur de la fenêtre décide des mots écrits ; partent d’abord ceux qu’une infobulle répète | Heure, jour, vitesse, argent, réputation et étoiles restent toujours écrits |
| Problèmes | Dans une place de largeur fixe entre les étoiles et « Demandes » : nom, nombre, étage du plus proche, selon la part de chacun | Un problème qui arrive ne déplace plus aucun bouton |
| Numéros d’étage | Chiffres de l’interface redessinés au grain de la tour, au fond de chaque gaine qui dessert l’étage, derrière les cabines ; sinon sur une plaque au bord de la tour ou de l’écran. L’étage choisi ou visé est écrit sur laiton aux deux endroits | Un ascenseur express n’a de numéro qu’aux halls. Choix du joueur : numéros discrets, qu’une cabine peut cacher, puisque la carte dit aussi les étages |
| Vue éloignée | Un numéro tous les 5 ou 15 étages, toujours au bord de la tour | Une cabine cachait trop souvent le seul numéro des environs |
| Plan | 50 px, toute la hauteur sous la barre, numéros à gauche de la miniature, zoom et tour entière en bas. Refermable d’un clic ou avec P, comme « plan ». Refermé, ses quatre boutons (ouvrir, tour entière, zoom) restent au bord de l’écran, ou au bord du panneau ouvert à droite ; même touche sur AZERTY et QWERTY | M change de place d’un clavier à l’autre |
| Bouton Construire | Flottant, toujours au même endroit, en bas à droite contre la carte : fiches et tableaux s’arrêtent au-dessus. Le tiroir s’ouvre à sa place, onglets et premières cartes du côté de la souris | L’action la plus fréquente, sans aller-retour de la souris |
| Tiroir Construire | Cartes entières, de 3 à 7 selon la largeur, prix en texte courant. Le conseil de la pièce choisie s’ajoute au-dessus des onglets | Les cartes ne bougent pas sous la souris |
| Vue colorée | « Vue » reste allumé tant qu’une vue est active, Échap la quitte ; les numéros d’étage y sont plus visibles | Construire depuis une vue laissait la tour sombre sans le dire |
| Pause | Le message part au bout de 6 s | Le bouton allumé de la barre le dit déjà |
| Offres (politique, prêt) | Sous les étoiles, cachées pendant qu’une fiche, un tableau ou un dialogue est ouvert | Les panneaux de droite viennent jusque-là |
| Demandes et avis | Une colonne, deux seulement si elle serait coupée | La tour garde 320 px de plus |
| Mouvements | L’écran suit la simulation avec un tick et 30 ms de retard, à allure régulière ; en pause, tout glisse jusqu’au dernier tick (`src/render/playback.ts`) | Les ticks arrivent avec 5 à 15 ms d’avance ou de retard, ce qui se voyait |
| Étape d’Odette | Sa carte n’est ramenée à l’écran qu’une fois, puis après un appui sur le bouton cerclé qui y mène. Replier, déplier ou annuler ne la ramène pas | Un onglet ouvert par le joueur était aussitôt quitté |
| Cibles à la souris | 36 px en général, 32 px au moins ; 44 px de haut au doigt | |

## Retours 4 : employés, hall et difficulté (règles dans RETOURS-4.md)

| Sujet | Décision | Raison |
|---|---|---|
| Difficulté | Un seul réglage, plus dur. Payer ne règle plus rien : chaque problème a une cause et un remède durable | Choix du joueur |
| Préavis | Un seul critère de sortie, le moral prévu ; pas de bouton « accorder » | Un bouton payant aurait ramené l'ancien défaut |
| Promesses | Le soir où un métier passe sous 40, sa paie et ses équipes ne baissent plus pendant 12 jours, sauf salaires impayés | Monter la paie à 19 h 59 puis la baisser à 20 h 01 annulait la grève. Sans l'exception, un joueur ruiné ne pouvait plus économiser |
| Charge de travail | Figée à partir du préavis, puis partagée entre tous les locaux du même type | Un jour creux n'est pas un remède, un local de plus en est un |
| Contournement accepté | Construire un local puis le démolir peut annuler un préavis | Il coûte la moitié du local et la charge revient ; interdire la démolition bloquerait des travaux légitimes |
| Démissions | Aucune entre un préavis et la fin de la grève, ni pendant les jours calmes | Le départ du seul réceptionniste valait une paix |
| Réceptionnistes | Un seul au départ | Avec deux, le hall ne montrait son rôle qu'à la 2e étoile |
| Prestataire | Son prix monte de moitié à chaque appel des 9 derniers jours, jusqu'à 10 fois | Sans plafond haut, payer restait plus simple que d'embaucher |
| Rue | Ni bus ni camionnette | Ils cachaient la file et le piquet |

## Retours 5 : escaliers, chambres, locaux reliés (règles dans RETOURS-5.md)

| Sujet | Décision | Raison |
|---|---|---|
| Escaliers | Devant les pièces, sans prendre de case, style ajouré | Demande du joueur ; des marches pleines cachaient les occupants |
| Prix de l'escalier | Inchangé, 5 000 € | Mesuré sur 144 parties bâties autour des escaliers : fin au mieux 5 % plus tôt, et deux fois moins de cabines |
| Contrepartie | Le bruit dans les pièces calmes traversées | Un escalier ne coûte plus de place : il fallait encore un choix à faire |
| Limite de 3 volées par trajet | Gardée | Sans elle, les escaliers remplaceraient les ascenseurs |
| Chambres | Familiale et auberge ; pas de chambre triple | Une triple serait la même chambre avec un autre chiffre |
| Locaux reliés | À l'horizontale, 3 au plus, même type et même prix | À la verticale, les gens passeraient encore par l'ascenseur : l'image mentirait |
| Essai d'un prix | Il relie aussitôt des voisins au même prix, et le groupe suit ensuite | La fiche l'annonce dès que le lien est fait ; une confirmation à chaque prix gênerait davantage |

## Onglet des demandes

| Sujet | Décision | Raison |
|---|---|---|
| Demandes en cours | Une seule dépliée à la fois, sur ordinateur comme sur téléphone ; plus de seconde colonne | Choix du joueur : l'onglet prenait trop de place |
| Ordre | Conflits puis incidents dont personne ne s'occupe, puis de la plus récente à la plus ancienne | Les nouvelles se perdaient entre celles en cours et les anciennes |
| « Nouveau » | Une demande le garde jusqu'à ce qu'elle soit dépliée, et la touche « Demandes » aussi. Aucune nouvelle ne se déplie toute seule pendant que l'onglet est ouvert | Ouvrir l'onglet les marquait toutes comme lues |
| « Dernières demandes » | Repliées en une ligne, avec leur nombre | Jusqu'à 8 demandes finies restaient dépliées |
| Annonce d'une demande | Elle ouvre l'onglet sur cette demande, dépliée et à l'écran. La vue garde sa place et son zoom ; « Voir » mène au lieu | L'annonce ne menait pas à sa demande, et la vue reculait sur toute la tour |

## Retours 6 : notes, rentabilité et indices (règles dans RETOURS-6.md)

| Sujet | Décision | Raison |
|---|---|---|
| Vues « Notes » et « Rentabilité » | Locaux teintés, sans chiffre | Choix du joueur ; les valeurs sont dans la fiche |
| Service | Le moral de l'équipe d'un local change l'humeur de ses clients, de −8 à +8 | Aucune note ne dépassait 4,4 à prix normal : les 5 étaient hors d'atteinte |
| Indices | On montre un état ou un regret, jamais le remède | Demande du joueur |
| Note du vieux grand projet dans les tests | Seuil de 3,9 au lieu de 4 | Selon le tirage, elle descendait déjà à 3,94 avant ce changement |
| Fiche repliée sans défilement | Hauteur selon le contenu, trois rangées ; barre du bas gardée | Demande du joueur : le défilement gênait, et retirer la barre aurait éloigné pause et problème suivant du pouce |
| Cordon de la plaque d'étage, téléphone | Part du bord de la fiche | Il dépassait sur la tour |

## Retours 7 : locaux reliés sur deux étages (règles dans RETOURS-7.md)

| Sujet | Décision | Raison |
|---|---|---|
| Locaux reliés | 15 types, sur le côté et en hauteur, 3 par étage et 2 étages au plus. Remplace la décision « à l'horizontale seulement » | Choix du joueur. L'escalier intérieur est un vrai trajet : l'image ne ment plus |
| Escalier intérieur | Déduit des locaux et des volées, jamais enregistré | Les anciennes parties s'ouvrent sans conversion |
| Volée payante à la même place | L'escalier intérieur s'écarte ; refus seulement s'il n'a plus aucune place | Refuser chaque fois aurait condamné des façades entières |
| Trajets | Deux réseaux, public et personnel ; les trajets identiques ne comptent qu'une fois | Les escaliers du personnel ne servent qu'à lui ; les volées parallèles cachaient parfois le bon ascenseur |
| Équilibre | Blocs de 6 locaux gardés | 27 parties appliquées et 27 fondées sur les escaliers intérieurs : fin aux jours 147,4 et 146,4 en moyenne, contre 147,8 sans locaux reliés |
| Pose | Un local pointé à une case d'une place qui le relie s'y range | L'alignement exact était difficile à viser. À la souris, on ne peut plus laisser une seule case vide à côté d'un local identique |
| Prix | Second appui seulement si des pièces ne seraient plus desservies | Une confirmation à chaque prix gênerait |
| Fiche d'un local | Plus de message sur l'équipe attendue ni sur les locaux reliés dans la fiche courte. À la place, « Ouvert » ou « Fermé » au début de la ligne sous le nom (jamais dans le titre, qu'elle allongeait), et les heures d'ouverture dans la description | Demande du joueur : ces messages n'apportaient rien |
| Serre | Ses petites lampes s'éteignent dès qu'un des deux jardins est fermé ou inaccessible | Relecture : elles brillaient dans un jardin noir |
| Loyer du duplex | 4 000 € au lieu de 3 600 € | À 3 600 €, il rapportait moins qu'un appartement, par euro et par case |
| Odette et la boulangerie | L'étape demande toujours un café ; avec une boulangerie seule, elle le dit | La suite parle de serveurs et de cartes |
| Files devant les ascenseurs | Chacun attend devant la gaine qu'il va prendre | À une gaine seule, personne n'était dessiné ; dans une grande tour, la moitié seulement |
| Durée de partie | Robot appliqué qui compte les salaires : fin au jour 147 en moyenne, de 133 à 161 | 27 parties ; inchangée par les trois locaux |
| Note du duplex | Partagée avec les appartements, « Résidence » | Seul, chacun mettait des semaines à quitter sa note de départ |
| « La partie continue dans un autre onglet » | Le jeu retient la plus récente de ses propres sauvegardes | Une sauvegarde faite pendant qu'une nouvelle partie démarrait passait pour celle d'un autre onglet |
| Exploit du musée | 15 demandes satisfaites à partir de la 4e étoile, au lieu d'un hôtel ou d'une galerie bien noté | Choix du joueur. Une note monte en un ou deux soirs dès que les prix baissent : 4 parties sur 27 seulement tombaient dans la bonne période, quelle que soit la note |
| Coût et demande des grands lieux | Prix baissés de 10 à 20 %, demande d'un tiers | Trop chers pour valoir la peine, trop demandés dès l'ouverture |
| Cinéma | Public vu de dos devant l'écran, salle éteinte pendant le film | Demande du joueur : de face, personne ne semblait regarder |
| Fauteuils roulants | Jamais sur une marche ni un siège surélevé ; une place à plat est marquée au cinéma | Un fauteuil sur des gradins ne tient pas debout |
| Carte verrouillée | Un appui dit la condition entière, sur l'écran d'ordinateur aussi | Au doigt, une infobulle ne se lit pas |
| « Voir » sur une demande | Le local ou l'ascenseur concerné est encadré 4 s ; tout l'étage pour une coupure de courant, un tapage ou une opportunité sans visiteurs | Demande du joueur : la vue se déplaçait sans dire de quel local il s'agissait |

### Centre-ville élargi

| Sujet | Décision | Raison |
|---|---|---|
| Largeur | 64 cases au lieu de 56 | Avec les ascenseurs de service et les express, 18 cases sur 56 partaient en gaines. En tourisme, la tour touchait le 79e et dernier étage dans les deux parties mesurées |
| Pas plus large | 72 cases essayées, puis écartées | La tour s’arrêtait au 52e ou au 59e étage, avec 1 ou 2 express : le lieu perdait son caractère |
| Côté ajouté | 8 cases à droite, le hall ne bouge pas | Rien à déplacer dans une ancienne partie |
| Anciennes parties | Élargies au chargement, avec les règles actuelles de leur lieu (`adoptPlace`), une fois la somme de contrôle vérifiée | L'élargissement change l'état, donc la somme |
| Robot | Pose un ascenseur de service en ville aussi, et un second au-dessus du premier dès que 15 étages sont hors de sa portée | Le lieu était réglé sans lui ; sa portée est de 45 étages, la tour en compte jusqu'à 90 |

### Bord de mer durci

| Sujet | Décision | Raison |
|---|---|---|
| Durée visée | La même que les deux autres lieux | Ouvert après la ville, il se finissait 9 jours plus tôt |
| Charges | +20 % | Le réglage qui pèse le plus |
| Saisons | Touristes +20 % puis −60 %, au lieu de +40 % puis −40 % | La basse saison seule ne changeait presque rien, même à −70 % : 1 à 2 jours. La haute, moins généreuse, retire environ 3 jours d'avance au tourisme |

### Désert

| Sujet | Décision | Raison |
|---|---|---|
| Groupe prioritaire | Vaut à partir du prochain lever du soleil. Le choix en attente et la fraîcheur qu'il donnera sont annoncés | La chaleur compte à une heure précise pour chaque public : trois clics par jour suffisaient à tout rafraîchir |
| Voitures | Un cadre ou une famille sans place de parking perd 8 points d'humeur, au désert seulement | Sans cette règle, une tour sans aucun parking finissait le même jour : le sous-sol n'avait que deux usages. À 6 ou 7 points, on s'en passait encore ; à 10 ou 12, le joueur appliqué finissait parfois après le jour 163 |
| Parkings hors des affaires | Presque sans effet en tourisme et en culture, accepté | Y amener les touristes en voiture demanderait un nouveau réglage complet, pour un lieu déjà jugé intéressant |
| Sable | 12 étages, et 12 de plus par fondation, au lieu de 10 et 10 | Quatre fondations portent exactement les 60 étages, et une tour de deux fondations peut finir |
| Charges | Pas de majoration, au lieu de +10 % | Avec elle, la plus lente des 15 parties appliquées finissait au jour 166. L'économie serrée tient au prix du froid et des fondations |
| Prix | Climatisation 50 000 € et 1 000 € par jour, fondation 50 000 € | Même raison |
| Humeur au chaud | −12 en détendue, −18 en exigeante, moitié de plus pour les familles et les retraités | À −10, se passer de climatisation en tourisme ne coûtait plus 20 % |
| Fraîcheur et regrets | Au-dessus de 80 %, un avis ne se plaint jamais de la chaleur | La vue dit « Frais » |
| Climatisation inaccessible | Ne refroidit pas et ne s'use pas ; même dessin qu'en panne | Personne ne peut l'entretenir |
| Bleu | Permis dans la tour, pour la climatisation seulement | C'est le signe du froid |
| Catalogue | Le hall et les escaliers s'y montrent dans les matériaux du lieu, partout | Ils montraient toujours ceux de la ville |
| Odette | Deux notes au départ : rien ne presse. Plus tard, les voitures sans place, puis la réputation qui manque de peu avant la 5e étoile | Dépenser sa caisse en froid le premier jour coûte 12 à 38 jours. Sans hausse des salaires au bon moment, une partie sur trois en affaires n'était pas finie au jour 195 |
| Montgolfières | Décollent une fois le soleil haut, de 8 h 30 à 11 h, et atterrissent au crépuscule. Trois rangées, de plus en plus petites et pâles | Demande du joueur : elles montaient en même temps que le soleil, comme attachées à lui |
| Place montrée par Odette | Rien ne se montre dans la tour, et la vue n'y va pas, tant que sa carte n'a pas été dépliée | Demande du joueur : sur un petit écran, « Ici, par exemple » apparaissait sans qu'on sache quoi construire |
| Air qui tremble | Paysage lointain découpé en bandes que la scène déplace, arrêté si l'on réduit les mouvements | Le même dessin sert au jeu, à l'aperçu et à l'image du titre |
| Musique | Mode hijaz sur ré, 76 à la minute, oud et qanun, tambour léger dans deux parties sur six | Une couleur à lui, sans fatiguer |
| Ambiance | Vent léger le jour, grillons de 19 h 15 à 6 h 50 | Aucune voiture ni mouette |

### Vieille ville

| Sujet | Décision | Raison |
|---|---|---|
| Règles | Des briques décrites dans `Place` : plusieurs bâtiments, déjà construits, non modifiables, déblais, trouvailles, effet sur ce qui touche | Demande du joueur : le moins de sur-mesure possible, pour que d'autres lieux s'en servent |
| Trajets | Calculés par bâtiment et par étage, le rez-de-chaussée étant commun. D'un bâtiment à l'autre, en deux fois, avant et après la rue | Trois ascenseurs de suite au plus : un seul calcul aurait laissé des gens en route |
| Tas et trouvailles | Une liste à part, pas des locaux. Tirés au sort à part, d'après la graine | Près de 400 tas ralentiraient le jeu, et rien d'autre dans la partie ne doit en dépendre |
| Prix du déblai | 1 700 € par case et 400 € de plus par étage, au lieu de 350 € et 100 € | Aux premiers prix, cinq parties sur neuf finissaient trop tôt. Et céder une trouvaille pour 120 000 € demande un déblai plus cher : sinon, creuser pour vendre rapporterait |
| Gêne des déblais | −10 par tas, à gauche et à droite seulement | Demande du joueur : on ne voit pas ce qu'il y a au-dessus ou en dessous. Les ignorer ne coûte plus qu'environ 1 % de temps : accepté, et −15 n'y changeait rien |
| Portée d'une trouvaille | 12 cases à gauche et à droite, sur son étage | Idée du joueur. Avec ses deux voisins seulement, ou jusqu'à 8 ou 10 cases, garder ou céder changeait trop peu ; 15 n'apportait rien de plus |
| Trouvaille gardée | Double les ventes des commerces à sa portée, au lieu d'amener 40 % de touristes | Les touristes ne changeaient rien, même à 250 % : les locaux sont presque pleins. |
| Autres effets essayés | 50 % de plus pour tous les locaux : tout garder valait autant que choisir. Un entretien de 2 000 € par jour : efficace, mais un chiffre de plus à retenir | Trois approches mesurées, 15 parties chacune |
| Montant d'une trouvaille | 120 000 €, au lieu de 25 000 € | À 25 000 €, céder ne se sentait pas |
| Partage des trouvailles | Chaque bâtiment a sa part, selon sa surface | Tirées partout au hasard, elles rendaient le campanile rentable à creuser |
| Trouvaille de l'entrée | Sous un des deux tas les plus proches au-dessus du hall | Dans la cave, le débutant la manquait 4 fois sur 10 et sa 2e étoile passait du jour 4 au jour 10 |
| Céder une trouvaille avec « Démolir » | Deux clics, un seul pour un tas | Elle apparaît sous le pointeur pendant qu'on nettoie une rangée, et céder est définitif |
| Anciennes parties de ce lieu | Gardent leurs murs et leurs places libres | Des murs changés laisseraient des locaux dehors |
| Mots | « La tour » a disparu des textes communs à tous les lieux. « Tour ouverte » devient « Portes ouvertes », « Tour connectée » devient « Carnet d'adresses » | Six bâtiments ne sont pas une tour, et deux versions de chaque texte seraient à entretenir |
| Bâtiments dessinés | Couleur, mur, toit et couronnement par bâtiment. La façade suit la part déblayée, en cinq étapes | On voit de loin où l'on en est ; un autre lieu décrit les siens sans nouveau dessin |
| Vue de tous les bâtiments | Les collines s'enfoncent, et les ruines enfouies rapetissent avec la ville | Au téléphone, la ville ne fait que 50 pixels de haut : c'est elle qu'on doit regarder |
| Sous la ville | Un temple, des arcades, des tunnels, une citerne, toujours plus sombres que les locaux | Le sol vide remplissait la moitié de l'écran d'un téléphone |
| Trouvailles dessinées | Dans le mur : même pierre, même lumière, corniche et sol qui continuent. Aucun fond | Demande du joueur : on aurait dit une image posée |
| Étage déblayé | Retrouve aussitôt ses fenêtres et son mur propre, là où le tas était | Demande du joueur |
| Fenêtres la nuit | Aucune ne s'allume, hors des pièces occupées | Demande du joueur : personne n'habite là |
| Rues | Ce qui s'y trouve est derrière les passants, et les Vespa roulent lentement | On doit voir les gens traverser |
| Pluie | Un jour sur cinq, l'après-midi, sans effet | Un peu de vie, aucune règle |
| Musique | 6/8, la mineur puis la majeur, guitare et mandoline. Le trémolo dans deux parties sur six seulement | L'oreille se repose |
| Ambiance | Fontaine, martinets, grillons, cloches à 8 h, midi et 19 h | Aucune voiture |
| Robots | Six joueurs de plus : par rangées, au plus pressé, au moins cher, tout garder, tout céder, tout en logements | Chacun ne diffère de l'appliqué que par son habitude |
| Prix pendant le chantier du grand projet | Le robot les garde bas tant que l'humeur n'a pas 8 points de marge | Il les remontait trop tôt, et les travaux s'arrêtaient deux jours sur trois |
| Joueur indifférent | Peu de grèves ici, accepté : il finit 6 % plus tard | Dans des bâtiments bas, le personnel attend peu les ascenseurs. Trois approches essayées |
| Contrôle de la piscine en affaires | On demande au collectionneur de l'obtenir, plus au joueur appliqué | Ses logements prennent la place du reste : dans des murs fixes, s'en passer est un choix |

### Gestes

| Sujet | Décision | Raison |
|---|---|---|
| Molette | Décidé au début du geste, gardé jusqu'à une pause : zoomer, ou déplacer la vue, jamais les deux | Le joueur voyait les deux à la fois. L'ancienne règle regardait chaque mouvement, petit ou grand |
| « La molette zoome toujours » | Une case dans les réglages, décochée au départ | Une souris lissée par son pilote envoie la même chose qu'un pavé tactile : aucun navigateur ne les distingue à coup sûr |
| Poignée d'ascenseur relâchée | C'est un ordre, que rien ne reprend. S'il ne construit rien, le jeu dit pourquoi | Un appui ailleurs pendant le calcul du prix le perdait en silence |

### Parties de test plus rapides

| Sujet | Décision | Raison |
|---|---|---|
| Preuve | `tools/bots/fingerprints.ts` compare 55 parties entières, chaque jour, avant et après un changement | Demande du joueur : accélérer sans rien changer au jeu |
| Simulation | Trajets, listes de pièces et comptes gardés tant que rien n'a changé ; ceux qui ne bougent pas sont passés d'un coup d'œil | 36 à 53 % de temps en moins par partie |
| Bilan des robots | Résultats gardés sur le disque, rejoués seulement si le jeu, ses données ou les robots changent. Une partie déjà trop en retard s'arrête | Un bilan relancé sans changement prend moins d'une seconde |
| `nextActionTick` | Ne s'écrit que par `actAt()` | L'écrire autrement pourrait laisser quelqu'un endormi. `tests/wake.test.ts` y veille |

### Partie exigeante et ouverture des lieux

| Sujet | Décision | Raison |
|---|---|---|
| Choix des règles | Redemandé à chaque nouvelle partie, sur « Détendue » par défaut | Choix du joueur |
| Marque dorée | Gardée dans les réglages de ce navigateur | Comme le nombre de tours finies |
| Barre haute du téléphone | Sous 430 px, « Exigeante » ne se lit que dans les objectifs et la liste des parties | La place manque |
| Contrôle du joueur hésitant | Remplacé par un joueur distrait, qui ne joue qu'à 8 h et à 20 h | L'hésitant est aussi rapide que l'appliqué |
