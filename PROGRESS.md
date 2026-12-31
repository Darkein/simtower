# Avancement

## M1 Tranche jouable : terminée

| Critère | Résultat |
|---|---|
| Partie de 1★ à 3★ dans le navigateur | Réussie (`npm run e2e`, Chrome) et refaite dans le navigateur intégré |
| À la souris | Ascenseur, bureaux, café, annulation, cabine ajoutée, priorité du matin, politique |
| Bot jusqu'à 3★ | 2★ vers le jour 10 à 15, 3★ vers le jour 38 à 40 ; un bot négligent reste à 2★, sans faillite |
| Sauvegardes | Export puis import identiques, fichier invalide refusé |
| Tests | 22 sur 22 |
| Captures | `captures/m1/` |

Banc de 10 000 personnes avec tous les systèmes (Apple M4) :

| Mesure | Seuil | Navigateur intégré (2200 × 1300) | Chrome 159 (1600 × 960) |
|---|---|---|---|
| Tick moyen / 95e centile | 1 / 4 ms | 0,21 / 0,9 ms | 0,21 / 0,8 ms |
| Images/s, ×1 et ×6 | 60 | 60 | 60 |
| Travail par image, 95e centile | 8 ms | 4,8 ms | 2,5 ms |
| Personnes visibles, minimum | 2 000 | 5 382 | 2 291 |

20 000 personnes sur 120 étages, sous Node : 0,52 ms en moyenne, 1,75 ms au 95e centile. Le pire tick atteint 34 ms (16 ms à 10 000).

Non vérifié : le son à l'oreille, le pavé tactile réel, l'équilibrage par un humain.

### Jouer

- `npm run build`, puis `npx vite preview --port 4173` et http://localhost:4173
- Partie juste avant 2★ : `sauvegardes/avant-2-etoiles.json`, à importer depuis l'accueil (refaite par `node tools/bots/make-save.ts`)

## M0 Socle : terminé

Mac Apple M4, tour de test de 10 000 personnes.

| Critère | Seuil | Navigateur intégré (Chrome 156) | Chrome 159 |
|---|---|---|---|
| Tick moyen, jour ouvré | ≤ 1 ms | 0,14 ms | 0,15 ms |
| Tick, 95e centile | ≤ 4 ms | 0,6 ms | 0,7 ms |
| Images/s, ×1 et ×6 | 60 | 60 | 60 |
| Travail par image, 95e centile | ≤ 8 ms | 3,0 ms | 2,9 ms |
| Images au-delà de 25 ms | < 1 % | 0 % | 0 % |
| Personnes visibles, minimum | 2 000 | 2 161 | 2 168 |
| Déterminisme sur 30 jours | identique | test Vitest réussi | |
| Mémoire après 86 400 ticks accélérés (1 h en ×6) | ± 10 % | +1 % (176 → 178 Mo), estimation | |

Conclusion : TypeScript suffit, pas besoin de Rust/WebAssembly à ce stade.

La mesure d'une heure réelle a été remplacée par un accéléré à la demande du propriétaire. Elle couvre tous les ticks d'une heure, mais seulement quelques minutes d'images.

### Limites mesurées

Jour ouvré, régime établi, simulation seule sous Node. « 1er jour » inclut le calcul des itinéraires, refait à chaque modification d'une gaine.

| Personnes | Tour (cases × étages) | Pièces | Tick moyen / 95e | 1er jour : 95e / pire |
|---|---|---|---|---|
| 10 000 | 140 × 60 | 1 204 | 0,07 / 0,12 ms | 0,8 / 3 ms |
| 20 000 | 280 × 60 | 2 408 | 0,14 / 0,22 ms | 3,3 / 16 ms |
| 20 000 | 140 × 120 | 2 408 | 0,28 / 1,27 ms | 2,9 / 5 ms |
| 40 000 | 560 × 60 | 4 816 | 0,26 / 0,32 ms | 12,6 / 94 ms |
| 40 000 | 140 × 240 | 4 816 | 1,10 / 5,20 ms | 4,2 / 7 ms |
| 50 000 | 700 × 60 | 6 020 | 0,36 / 0,48 ms | 24,7 / 164 ms |
| 80 000 | 1 120 × 60 | 9 632 | 0,68 / 0,67 ms | 90 / 539 ms |
| 80 000 | 560 × 120 | 9 632 | 4,36 / 23,2 ms | 65,6 / 184 ms |

Affichage dans le navigateur intégré, fenêtre 3840 × 2160 :

| Personnes simulées | À l'écran | Images/s | Travail par image, 95e centile |
|---|---|---|---|
| 20 000 | 13 500 | 60 | 3,2 ms |
| 50 000 | 28 700 | 60 | 4,2 ms |
| 80 000 | 47 700 | 60 | 3,5 ms, mais simulation à 9 ticks/s au lieu de 24 le premier jour |

- **Tous les seuils sont tenus jusqu'à 20 000 personnes**, le double du besoin.
- Au-delà, le frein est le calcul des itinéraires quand beaucoup de gaines desservent les mêmes étages, pas l'affichage.
- Dès 20 000 personnes, les ascenseurs de la tour de test saturent (25 à 93 min d'attente moyenne) : les grandes tours mesurent la charge, pas une partie réaliste.
- Le plus grand lieu, la montagne, fait 100 × 50 cases avec ses sous-sols, soit 5 000 cases contre 8 400 pour la tour de test.

## M1 à M5 : terminés

L'arrêt 1 a été levé par le propriétaire. Il ne reste que l'arrêt 2, son essai d'une partie.

| Jalon | Preuve |
|---|---|
| M1, M2 | `npm run e2e` : partie de 1★ à 3★ à la souris, puis fin du grand projet et inauguration |
| M3 | 3 lieux et 3 vocations achevables ; captures à 4 heures du jour par `node tools/e2e/places.ts captures/m5` |
| M4 | Tableau ci-dessous |
| M5 | Tutoriel testé (`tests/game.test.ts`), aucun texte sous 14 px, partie entière jouée dans Chrome sans erreur en console (`node tools/e2e/full.ts`) |

### Équilibrage (M4)

153 parties jouées par les bots, `npm run balance`, 4 min 20 s.

| Critère | Seuil | Mesure |
|---|---|---|
| Fin du bot spécialisé, 45 parties | jour 120 à 240 | jour 125 à 150 |
| Vocation la plus lente d'un lieu | + 25 % au plus | + 2 % en ville, + 6 % à la mer, + 5 % à la montagne |
| Vocation la plus rapide | différente selon le lieu | affaires en ville, tourisme à la mer, culture à la montagne |
| Part d'un seul type de pièce | 35 % au plus | 31 % au plus |
| Jours de suite sans pouvoir payer une pièce | 3 au plus | 0 |
| Temps sans demande active | 1 jour au plus | 0,4 jour |
| Monoculture | jamais plus de 3★ | 1★ |
| Bot passif | 3★ avant le jour 240, finit après le spécialisé | 3★ entre les jours 51 et 63, finit 6 à 11 jours plus tard |
| Bot casseur | argent positif et réputation d'au moins 3 en 30 jours | au moins 61 000 € et 3,9 |

L'écart entre vocations est faible, de 3 à 8 jours : le choix change la façon de jouer plus que la durée.
Le bot joue sans hésiter : un joueur humain mettra plus de jours.

### Performance (M5)

Mac Apple M4, Chrome 159, midi d'un jour ouvré.

| Mesure | Seuil | Tour 5★ réelle, 6 302 personnes | Tour de test, 10 000 personnes |
|---|---|---|---|
| Tick moyen / 95e centile | 1 / 4 ms | 0,09 / 0,2 ms | 0,20 / 1,1 ms |
| Images/s, ×1 et ×6 | 60 | 60 | 60 |
| Travail par image, 95e centile | 8 ms | 4,0 ms | 4,5 ms |
| Images au-delà de 25 ms | < 1 % | 0 % | 0 % |
| Personnes visibles, minimum | 2 000 | 321 | 2 315 |

Mémoire après 86 400 ticks sur la tour 5★ : 11,8 puis 9,9 Mo, aucune croissance.

### Non vérifié

- Le son n'a pas été écouté : seul le code qui le joue a été exécuté.
- Aucun humain n'a encore joué une partie complète.

### Rejouer

- `npm test` : 52 tests
- `npm run e2e` : partie de 1★ à 3★, environ 25 s, sans fenêtre
- `npm run bench:sim` : simulation seule, sous Node
- `npm run bench:load -- <blocs> <étages>` : charge, 1 bloc = 140 cases de large
- `npm run bench:browser` : banc complet, environ 25 s, sans fenêtre
- `npm run bench:tower` : même mesure sur la tour 5★ de `sauvegardes/grand-projet.json`
- Navigateur intégré : serveur `game-test-build`, page `/?scene=stress&blocks=1&floors=60`, fonctions dans `window.testApi`

Captures : `captures/`

## Refonte : dessin, interface, téléphone (24 décembre 2026)

Contrôlée sur la version publiée, critères de [SPEC-REFONTE.md](SPEC-REFONTE.md). Sept relecteurs ont relevé 106 défauts : les 54 bloquants et importants sont traités, les mineurs restants sont dans [REFONTE.md](REFONTE.md).

| Contrôle | Résultat |
|---|---|
| Tests | 91 réussis, équilibrage et déterminisme compris |
| Parties dans Chrome | 1★ à 3★ jouée, partie du premier jour au grand projet, gestes au doigt, bouton Retour : réussies |
| Partie de l'ancienne version | Enregistrée sur l'ancien site, reprise dans le nouveau au même montant |
| 10 000 personnes, au moins 2 671 visibles | 60 images/s, 7,2 ms au 95e centile à ×6 (limite 8) |
| Tour 5★ réelle | 3,3 à 4,1 ms sur ordinateur ; 1,5 à 2,8 ms en taille de téléphone, processeur ralenti 4 fois |
| Galaxy S23 | « Très fluide », essai du propriétaire |

Non vérifié : la musique n'a pas été écoutée par le développeur, seulement mesurée ; aucune partie complète jouée au doigt par un humain.

## Retours du propriétaire : téléphone, installation, Odette, ascenseurs, textes (25 décembre 2026)

Critères de [RETOURS-1.md](RETOURS-1.md). Trois joueurs d'essai ont relevé 39 défauts et cinq relecteurs ont repris le placement des textes ; les défauts bloquants et importants sont corrigés.

| Contrôle | Résultat |
|---|---|
| Tests | 133 réussis |
| Parties dans Chrome | 1★ à 3★, partie complète jusqu'à 5★, les trois lieux, gestes au doigt, bouton Retour, guide d'Odette sur ordinateur et téléphone, installation, mise à jour et départ hors ligne : réussis |
| Textes | 9 tailles d'écran, valeurs les plus longues : aucun coupé, recouvert, trop près d'un bord ou sous 14 px |
| Place de la tour, 360 × 645 | 85 % au repos, 77 % avec la carte repliée d'Odette (objectif 78 %) |
| 10 000 personnes et tour 5★ | 60 images/s, sous la limite de 8 ms par image |

Non vérifié :

- Aucun essai sur un vrai téléphone, ni installation réelle sur Android ou iPhone.
- Les nouveaux sons n'ont pas été écoutés.
- Deux fenêtres visibles côte à côte sur la même partie peuvent perdre jusqu'à 30 s de jeu.
- En paysage à 740 × 330, le rez-de-chaussée sort de l'écran pendant la pose du premier ascenseur.

## Deuxièmes retours : ménage, réparations, places, zoom, fiches (25 décembre 2026)

Critères de [RETOURS-2.md](RETOURS-2.md), choix dans [DECISIONS.md](DECISIONS.md). Trois joueurs d'essai ont relevé un défaut bloquant et plusieurs importants, tous corrigés.

| Contrôle | Résultat |
|---|---|
| Tests | 189 réussis |
| Parties dans Chrome | Les 11 essais, dont fiches tirées au doigt, gestes, guide sur ordinateur et téléphone, hors ligne : réussis |
| Textes, 9 tailles d'écran | Aucun coupé, recouvert, trop près d'un bord ou trop petit |
| Équilibrage, 153 parties de robots | Tous les critères tenus, fin entre les jours 126 et 148 |
| Ancienne tour de 80 étages, 15 jours | Au plus 0,9 % de pièces sales |
| 10 000 personnes | 60 images/s, 4,1 à 4,9 ms au 95e centile (limite 8) |
| Tour 5★ réelle | 4,4 ms au plus sur ordinateur, 3,4 ms au plus au téléphone, processeur ralenti 4 fois |

Limites connues :

- Aucun essai sur un vrai téléphone ; les sons n'ont pas été écoutés.
- L'annonce d'une demande peut cacher 8 s la pièce dont la fiche est ouverte.
- Sur une tour basse, la vue se réduit encore quand les doigts quittent l'écran en arrivant à la tour entière.
- Un café complet conseille d'en construire un autre même quand beaucoup de clients sont encore en route.

## Troisièmes retours : interface d'ordinateur et micro-lags (26 décembre 2026)

Demandes et choix du joueur dans [RETOURS-3.md](RETOURS-3.md), décisions dans [DECISIONS.md](DECISIONS.md). Deux versions comparées en images, puis deux relectures en jeu ; les défauts importants sont corrigés.

| Contrôle | Résultat |
|---|---|
| Tests | 196 réussis |
| Parties dans Chrome | Les 12 essais, dont le nouveau `guideTabs.ts` (onglets de Construire sur téléphone) : réussis |
| Textes, 11 tailles d'écran | Aucun coupé, recouvert, trop près d'un bord ou trop petit |
| Place de la tour au repos, 1600 × 960 | 92 % (calculé), contre 80 % avant |
| Cabines à ×6 sur ordinateur, images où le pas s'écarte de plus de 25 % | 0 %, contre 9 à 11 % avant |
| 10 000 personnes | 60 images/s, 4,3 à 5,1 ms au 95e centile (limite 8) |

Limites connues :

- Aucun essai sur un vrai téléphone ni sur un vrai écran à 120 Hz. Si un appareil n'arrive pas à calculer 24 pas par seconde à ×6, les mouvements restent irréguliers.
- À la sortie d'une pause en ×1, un quart de seconde passe avant le premier mouvement.
- Sur une tablette en 1366 × 1024, quatre sortes de problèmes à la fois ne montrent plus que leur signe, dans des touches de moins de 44 px de large.

## Quatrièmes retours : employés, hall et difficulté (28 décembre 2026)

Demandes et règles dans [RETOURS-4.md](RETOURS-4.md), décisions dans [DECISIONS.md](DECISIONS.md). Neuf lots développés en parallèle, 31 défauts confirmés en relecture, puis trois contrôles indépendants ; les défauts importants sont corrigés.

| Contrôle | Résultat |
|---|---|
| Tests | 342 réussis |
| Parties dans Chrome | Les 12 essais, sur ordinateur et téléphone simulé : réussis |
| Textes, 9 tailles d'écran | Aucun coupé, recouvert, trop près d'un bord ou trop petit |
| Équilibrage, 423 parties de robots | Tous les critères tenus. Joueur appliqué : fin entre les jours 133 et 166, sans grève |
| Payer pour tout régler | Fin 20 à 37 % plus tard, contre 5 à 8 % avant |
| Paie basse pour tous | 13 à 25 grèves en 150 jours, jamais plus de 3★ |
| Tour 5★ réelle | 4,4 ms au plus sur ordinateur, 4,1 ms au plus au téléphone, processeur ralenti 4 fois (limite 8) |

Limites connues :

- La 1re étoile reste calme pour un joueur appliqué.
- Une grande tour ancienne n'a qu'un hall : elle en demande un deuxième après 6 jours calmes, sinon la note baisse et l'accueil fait grève.
- À la mer, la file du premier jour peut atteindre 31 minutes et faire repartir une dizaine de visiteurs.
- Construire un local puis le démolir peut annuler un préavis, contre la moitié de son prix.
- Aucun essai sur un vrai téléphone.

## Cinquièmes retours : escaliers, chambres, locaux reliés (28 décembre 2026)

Demandes et règles dans [RETOURS-5.md](RETOURS-5.md), décisions dans [DECISIONS.md](DECISIONS.md). Six lots de développement, puis quatre relectures (simulation, abus des escaliers, affichage, essai en joueur) et un contrôle indépendant des corrections.

| Contrôle | Résultat |
|---|---|
| Tests | 406 réussis |
| Parties dans Chrome | Les 13 essais, sur ordinateur et téléphone simulé : réussis |
| Textes, 9 tailles d'écran | Aucun coupé, recouvert, trop près d'un bord ou trop petit |
| Équilibrage, 423 parties de robots | Tous les critères tenus. Joueur appliqué : fin entre les jours 133 et 163, sans grève |
| Escaliers partout, 144 parties | Aucune ne finit plus de 5 % plus tôt ; avec des ascenseurs qui sautent des étages, deux fois moins de cabines |
| Nouvelles chambres en masse | Fin 4 à 6 jours plus tard en moyenne : aucune ne domine |
| Tour 5★ réelle | 4,9 ms au plus sur ordinateur, 3,8 ms au plus au téléphone, processeur ralenti 4 fois (limite 8) |
| Anciennes parties | S'ouvrent toutes ; sans escalier, elles se déroulent comme avant |

Limites connues :

- Depuis la vue de toute la tour, le premier appui rapproche la vue : le second ne donne pas l'escalier.
- La fiche d'un ascenseur ne prévient pas des pièces coupées avant démolition, seul l'outil Démolir le fait. Une démolition ne se défait pas.
- Les robots d'équilibrage n'utilisent pas les escaliers.
- Aucun essai sur un vrai téléphone.

## Sixièmes retours : notes, rentabilité et indices (28 décembre 2026)

Demandes et règles dans [RETOURS-6.md](RETOURS-6.md), décisions dans [DECISIONS.md](DECISIONS.md).

| Contrôle | Résultat |
|---|---|
| Textes, 9 tailles d'écran | Aucun coupé, recouvert, trop près d'un bord ou trop petit |
| Équilibrage, 36 parties (appliqué et payeur, 2 tirages) | Tous les critères tenus, avant comme après |
| Fiche repliée du téléphone, 6 tailles d'écran | Rien de caché, dans tous les locaux et ascenseurs essayés |

Limites connues :

- Les autres joueurs simulés n'ont pas été rejoués.
- Sur la machine d'essai, sans carte graphique, `touch.ts` et la partie téléphone de `stairs.ts` échouent, avec ou sans ces changements.

## Septièmes retours, première livraison : locaux reliés sur deux étages (28 décembre 2026)

Règles dans [RETOURS-7.md](RETOURS-7.md), décisions dans [DECISIONS.md](DECISIONS.md). Socle, puis dessin, interface et équilibre en parallèle, puis quatre relectures (simulation, interface, affichage, parties au hasard) et une contre-vérification de chaque défaut.

| Contrôle | Résultat |
|---|---|
| Tests | 463 réussis |
| Parties dans Chrome | 12 essais sur 13 réussis. `touch.ts` échoue sur cette machine lente, comme avant ces changements : l'appui simulé dépasse la demi-seconde du jeu |
| Textes, 9 tailles d'écran | Une phrase d'aide trop longue sur ordinateur, raccourcie puis remesurée ; rien d'autre |
| Équilibrage, 27 parties par ligne | Joueur appliqué : fin au jour 147,4 en moyenne (132 à 154), contre 147,8 sans les locaux reliés. Style fondé sur les escaliers intérieurs : 146,4 (132 à 160) |
| Tours au hasard, environ 870 | Aucun plantage, aucun accès perdu, l'aperçu dit toujours vrai |
| Anciennes parties | S'ouvrent toutes, aucune pièce ne perd son accès |

Limites connues :

- Dans une tour de plus de 800 bureaux empilés, un jour simulé peut coûter jusqu'à deux fois plus.
- À la souris, on ne peut plus laisser une seule case vide à côté d'un local identique.
- Aucun essai sur un vrai téléphone.

## Septièmes retours, deuxième livraison : boulangerie, cabinet médical, duplex (28 décembre 2026)

Mêmes documents. Règles, puis dessin, interface et équilibre en parallèle, puis trois relectures et une contre-vérification de chaque défaut : cinq confirmés, corrigés.

| Contrôle | Résultat |
|---|---|
| Tests | 493 réussis |
| Parties dans Chrome | 14 essais réussis, avec le nouveau `tall.ts`. `touch.ts` passe maintenant sur une machine lente |
| Textes, 9 tailles d'écran | Aucun coupé, recouvert, trop près d'un bord ou trop petit |
| Équilibrage | Joueur appliqué, 27 parties : fin au jour 147 en moyenne (133 à 161). Style fondé sur les escaliers intérieurs, 9 parties : 145 (130 à 162) |
| Anciennes parties | S'ouvrent toutes, aucune pièce ne perd son accès |

Limites connues :

- Un très petit téléphone couché (667 × 331) laisse 3 px entre le texte de l'aperçu d'un ascenseur et son bord.
- Le robot appliqué ne vise pas les demandes de boulangerie et de cabinet médical : leurs récompenses ne sont pas vraiment éprouvées.
- Aucun essai sur un vrai téléphone.

## Septièmes retours, troisième livraison : exploits et quatre grands lieux (28 décembre 2026)

Mêmes documents. Règles, puis dessin, interface et équilibre en parallèle, puis quatre relectures et une contre-vérification de chaque défaut : tous confirmés, corrigés.

| Contrôle | Résultat |
|---|---|
| Tests | 530 réussis |
| Parties dans Chrome | 15 essais réussis, avec le nouveau `feats.ts` |
| Textes, 9 tailles d'écran | Aucun coupé, recouvert, trop près d'un bord ou trop petit |
| Équilibrage | Joueur appliqué, 27 parties : fin au jour 145 en moyenne (133 à 159). Style fondé sur les escaliers intérieurs, 9 parties : 144 (132 à 163) |
| Exploits, 27 parties | Cinéma 5 à 20 jours après l'étoile, piscine 4 à 29, grand magasin 8 à 33, musée 14 à 30 |
| Anciennes parties | S'ouvrent toutes, aucune pièce ne perd son accès |

Limites connues :

- Un exploit déjà atteint dans une ancienne partie est fêté au premier minuit. Pour le musée, elle repart de zéro demande.
- Avec douze grands lieux dans une très grande tour, une image prend 2 à 5 ms de plus, mesuré sans carte graphique.
- Sur un téléphone très petit couché (568 × 320), l'aperçu d'un grand lieu est serré.
- Aucun essai sur un vrai téléphone.

## Corrections : achat au téléphone et lignes dans le ciel (29 décembre 2026)

| Défaut | Cause | Correction |
|---|---|---|
| « Construire » restait grisé une fois l'argent gagné | Le prix n'était demandé que lorsque l'aperçu bougeait | L'aperçu suit l'argent et l'étoile, au doigt comme à la souris (`followMoney`) |
| Le local suivant était proposé une case trop loin | Demi-case arrondie vers le haut pour les largeurs impaires : chambre, suite, auberge | Il touche le précédent. Une place qui laisserait un vide de 1 ou 2 cases passe après une place contre un local |
| Lignes noires dans le ciel à certains zooms | Deux bandes voisines arrondies chacune de son côté | Même arrondi pour un bord commun (`snapEdge`) |
| « Annuler » semblait défaire la construction | | « Fermer », qui ferme le tiroir en un seul appui |

## Centre-ville élargi à 64 cases (29 décembre 2026)

Mesures faites avant de durcir le bord de mer, plus bas.

| Contrôle | Résultat |
|---|---|
| Tests | 546 réussis |
| Parties dans Chrome | 15 essais réussis |
| Joueur appliqué en ville, 9 parties | Fin au jour 147 en moyenne (139 à 154), contre 148 à 56 cases (143 à 159) |
| Autres lieux, 9 parties chacun | Bord de mer : 138 (133 à 144). Montagne : 149 (144 à 152). Rien n'y change |
| Tous les types de joueurs en ville, 121 parties | Critères tenus, sauf les deux ci-dessous |
| Anciennes parties | S'ouvrent, gagnent 8 cases à droite, rien ne bouge |

Même robot, ascenseurs éparpillés de la même façon partout, 3 parties par ligne :

| Lieu | Bien rangé | Éparpillé |
|---|---|---|
| Centre-ville, 56 cases (bien rangé : sans ascenseur de service, comme avant) | 149 | 162 |
| Centre-ville, 64 cases | 148 | 152 |
| Montagne | 148 | 145 |
| Bord de mer | 139 | 144, 132 et 196 : l'humeur des cadres y a retenu une partie 60 jours |

Limites connues :

- Une partie appliquée compte 41 % d'appartements, pour 35 % au plus. Déjà 39 % à 56 cases.
- Avec le grand magasin pour seul local dès son ouverture, une partie sur trois atteint la 5e étoile, de justesse (2 504 personnes). Il s'ouvre vers le jour 115, dans une tour déjà variée.
- La piscine s'ouvre parfois 4 jours après son étoile au bord de mer, pour 5 au moins. Déjà le cas avant.

## Bord de mer durci (29 décembre 2026)

| Contrôle | Résultat |
|---|---|
| Tests | 547 réussis |
| Joueur appliqué, 9 parties | Fin au jour 148 en moyenne (140 à 154), contre 138. Ville : 147, montagne : 149 |
| Vocations, médianes | Tourisme 143, culture 150, affaires 152 : le tourisme reste le plus rapide à la mer |
| Tous les types de joueurs, 121 parties | Critères tenus, sauf celui ci-dessous |

Limite connue : le cinéma s'ouvre 4 jours après son étoile dans une partie sur 9, et la piscine 3 ou 4 jours après dans les parties de tourisme, pour 5 au moins. La piscine le faisait déjà.

## Huitièmes retours, première livraison : désert, partie exigeante, ouverture des lieux (30 décembre 2026)

| Contrôle | Résultat |
|---|---|
| Tests | 657 réussis |
| Parties dans Chrome | 18 essais réussis, dont un nouveau pour le désert, sur ordinateur et téléphone. L'un d'eux (`finish.ts`) a dépassé son délai quand trois essais tournaient à la fois, puis a réussi deux fois de suite, seul |
| Textes, 9 tailles d'écran | Rien de coupé, de superposé ou de trop petit |
| Ville, mer, montagne en détendue | Mêmes empreintes qu'avant sur 100 jours (affaires et culture en ville, tourisme à la mer, culture à la montagne) |
| Désert, joueur appliqué, graines 1 à 5 | Médianes : affaires 151, culture 150, tourisme 155. La plus lente au jour 158 |
| Désert, joueur appliqué, graines jamais jouées avant (31 à 35, 41 à 44) | Jours 148 à 158 |
| 2e étoile | Jour 19, contre 18 en ville |
| Sans climatisation | Affaires et culture : jamais finies. Tourisme : +43 % |
| Climatisé à 100 % dès le premier jour | +4 à +5 %. Sur trois autres graines, égalité en affaires |
| Sans groupe prioritaire | +34 % en affaires, +7 % ailleurs |
| Sans parking | Affaires : jamais finie ou bien plus tard. Tourisme et culture : aucun effet |
| Trois tours différentes | Toutes finissent, à 3 % d'écart |
| Sous-sol de la tour appliquée | Plein à 93 % ou plus, fraîcheur de 55 à 88 % |
| Recherche d'une astuce : groupe changé chaque jour, parkings échangés le soir, climatisations vendues à la fin, tour sans cadres | Aucune ne bat le jeu honnête |
| Débutant qui dépense sa caisse le premier jour, 6 parties | S'en remet toujours, avec 12 à 38 jours de retard |
| Exigeante, joueur appliqué, quatre lieux | −1 à +3 % sur quatre graines (11 à 14), 48 parties par règle |
| Exigeante, joueur distrait | Finit toujours. **Critère manqué** : son retard ne se creuse pas partout. Ville : de 3,4 à 1,3 %. Mer : de 2,7 à 3,3 %. Montagne : de 4,0 à 4,8 %. Désert : de 3,9 à 3,8 % |
| Exigeante, caisse à −50 000 € au jour 60 | S'en remet dans les 48 parties, en 15 jours au plus |
| Travail par image et par tick, tour 5★ | Comme en ville : 2,4 à 6,3 ms par image sur ordinateur, 0,34 ms par tick |

Limites connues :

- La partie exigeante punit les grosses erreurs (une caisse vidée met plus longtemps à se remplir), pas la distraction.
- Dans quelques parties sur 48, le cinéma ou la piscine s'ouvrent 3 ou 4 jours après leur étoile, pour 5 au moins, et une partie en ville compte 39 % d'appartements, pour 35 % au plus. Déjà le cas avant.
- La fluidité elle-même n'est pas vérifiée : l'ordinateur de mesure n'a pas de carte graphique. Seul le travail du processeur est comparé à celui de la ville.
- Personne n'a écouté la musique ni l'ambiance du désert : volume, crêtes et dissonances sont mesurés seulement.
- Les parkings ne comptent qu'en affaires, et un même sous-sol (3 fondations, 9 climatisations, 16 parkings) convient presque partout.
- Sans hausse des salaires quand seule la réputation manque, une partie peut attendre des semaines juste sous 4. Odette le dit au joueur, si le guide est actif.

## Neuvièmes retours : la vieille ville (31 décembre 2026)

| Contrôle | Résultat |
|---|---|
| Tests | 850 réussis |
| Parties dans Chrome | Toute la série réussie, relancée après les retours du joueur. 340 poignées d'ascenseur tirées au hasard : aucune perdue |
| Ville, mer, montagne, désert | 55 parties, 6 373 jours : chaque jour identique à avant |
| Lieux inventés | Villes tirées au sort, avec ou sans murs fixes, déblais, trouvailles, chaleur : personne de bloqué entre deux bâtiments, l'écran et la simulation d'accord |
| Joueur appliqué, 60 parties (graines 1 à 10 et 40 à 49) | Jours 134 à 155, médiane 145. Sur des graines jamais jouées avant (200 à 204) : jours 138 à 153 |
| 2e étoile | Jour 20, contre 17 en ville |
| Tout garder, tout céder | +3,4 % et +4,1 % sur 60 parties, pour 3 % demandés. Sur les graines 200 à 204 : +4,1 % et +2,0 % |
| Déblayer par rangées, au moins cher | +7,6 % et +10,3 % |
| Ignorer la gêne des déblais | +1,4 %, pour 1 % demandé |
| Remplir de logements | Jamais fini : la 5e étoile reste hors d'atteinte |
| Creuser pour vendre | Fait perdre dans tous les bâtiments, dès la 1re trouvaille |
| Place à la fin | 88 à 95 % des cases utilisées, au plus 18 démolitions pour 400 locaux |
| Exigeante | +1,4 % pour le joueur appliqué. Tous finissent |

Limites connues :

- Garder ou céder une trouvaille pèse peu sur certaines parties : tout céder ne coûte que 2 % sur les graines 200 à 204.
- **Critère manqué** : en exigeante, ignorer les déblais ne coûte pas plus qu'en détendue.
- La molette n'a été essayée qu'avec des gestes simulés, pour chaque sorte de souris et de pavé tactile. Aucun essai dans Safari ni Firefox.
- Le joueur indifférent voit peu de grèves (2 parties sur 15, pour plus de la moitié demandé). Il finit 6 % plus tard.
- **Critère manqué** : en exigeante, le retard du joueur distrait ne se creuse pas sur les graines 1 à 5 (de 4,1 à 1,3 %). Sur 45 parties, il passe de 2,3 à 2,9 %.
- Un joueur hardi (aucune réserve, emprunts, prix hauts près des trouvailles) finit 5 % plus tôt que l'appliqué. Le prix haut sur tous les commerces pleins fait gagner 7 % ici, 3 % en ville.
- La fluidité n'est pas vérifiée sur un ordinateur avec carte graphique, ni sur un vrai téléphone.
