# Avancement

## M1 Tranche jouable : prête pour l'arrêt 1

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

### Rejouer

- `npm test` : 22 tests, environ 40 s
- `npm run e2e` : partie de 1★ à 3★, environ 25 s, sans fenêtre
- `npm run bench:sim` : simulation seule, sous Node
- `npm run bench:load -- <blocs> <étages>` : charge, 1 bloc = 140 cases de large
- `npm run bench:browser` : banc complet, environ 25 s, sans fenêtre
- Navigateur intégré : serveur `game-test-build`, page `/?scene=stress&blocks=1&floors=60`, fonctions dans `window.testApi`

Captures : `captures/`
