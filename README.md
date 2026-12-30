# Gratte-ciel

Jeu de gestion de tour en vue de coupe, en pixel art, jouable dans le navigateur : **https://darkein.github.io/simtower/**

Bâtis une tour, règle ses ascenseurs, écoute ses habitants et mène-la jusqu'à son grand projet. Trois vocations, quatre lieux, jouable sur ordinateur et téléphone. Aucune image ni aucun son importé : tout est dessiné et joué par le code ; seules les trois polices, libres, viennent d'ailleurs.

![Tour de centre-ville](docs/centre-ville.png)

| Bord de mer | Montagne | Désert |
|---|---|---|
| ![Bord de mer](docs/bord-de-mer.png) | ![Montagne](docs/montagne.png) | ![Désert](docs/desert.png) |

## Développer

Node 26 ou plus récent.

- `npm install`, puis `npm run dev`
- `npm test` : tests de la simulation, des dessins et de la musique
- `npm run e2e` : partie jouée dans Chrome
- `npm run e2e:texts` : placement et taille des textes sur tous les écrans, de 320 à 1920 px
- `npm run balance` : bots d'équilibrage
- `npm run art` : repeint les planches de dessins après un changement dans `tools/art/`
- `npm run icons` : repeint l'icône du jeu installé (`tools/art/icon.ts`)
- `npm run deploy:preview` : publie un aperçu sous `/apercu`
- `npm run deploy` : met le jeu en ligne sur GitHub Pages, à la main

Chaque changement de `main` est mis en ligne tout seul si les tests passent (`.github/workflows/deploy.yml`). L'aperçu ne change pas.

[SPEC.md](SPEC.md) décrit le jeu, [SPEC-REFONTE.md](SPEC-REFONTE.md) son dessin et son interface, [RETOURS-1](RETOURS-1.md) à [8](RETOURS-8.md) les règles changées ensuite, qui l'emportent, [RETOURS-9](RETOURS-9.md) le prochain lieu, pas encore réalisé, [DECISIONS.md](DECISIONS.md) les choix faits en route, [PROGRESS.md](PROGRESS.md) l'avancement.

Projet indépendant, sans lien avec les ayants droit de SimTower.
