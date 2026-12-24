# Gratte-ciel

Jeu de gestion de tour en vue de coupe, en pixel art, jouable dans le navigateur : **https://darkein.github.io/simtower/**

Bâtis une tour, règle ses ascenseurs, écoute ses habitants et mène-la jusqu'à son grand projet. Trois vocations, trois lieux, aucune image ni aucun son importé : tout est dessiné et joué par le code.

![Tour de centre-ville](docs/centre-ville.png)

| Bord de mer | Montagne |
|---|---|
| ![Bord de mer](docs/bord-de-mer.png) | ![Montagne](docs/montagne.png) |

## Développer

Node 26 ou plus récent.

- `npm install`, puis `npm run dev`
- `npm test` : tests de la simulation, des dessins et de la musique
- `npm run e2e` : partie jouée dans Chrome
- `npm run balance` : bots d'équilibrage
- `npm run deploy` : met le jeu en ligne sur GitHub Pages

[SPEC.md](SPEC.md) décrit le jeu, [DECISIONS.md](DECISIONS.md) les choix faits en route, [PROGRESS.md](PROGRESS.md) l'avancement.

Projet indépendant, sans lien avec les ayants droit de SimTower.
