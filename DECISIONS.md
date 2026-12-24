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
| Largeur du centre-ville | 56 cases au lieu de 48 | À 48, la tour pleine plafonnait à 2 374 personnes, sous les 2 500 de la 5e étoile |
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
