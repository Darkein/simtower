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
