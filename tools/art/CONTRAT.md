# Contrat de la refonte

Lire aussi `SPEC-REFONTE.md` et `REFONTE.md` à la racine. Le dossier `maquettes/` contient les dessins validés : c'est la référence visuelle, en lecture seule. `src/render/atlas/types.ts` est le format commun : ne le changer qu'en ajoutant, et le dire dans son rapport.

## Principe

- Le code de dessin vit dans `tools/art/` (TypeScript, exécuté par Node 26 sans DOM). `node tools/art/bake.ts` écrit les planches PNG dans `public/art/` et l'index dans `src/render/atlas/atlas.json`. Le jeu ne dessine plus rien au démarrage.
- Les anciens dossiers `src/render/art/` et `src/render/textures.ts` disparaissent à la fin.
- Une unité du monde = 1 pixel d'art. Une case = 32, un étage = 64. Zoom 1 = 1 pixel CSS par pixel d'art.
- Une pièce existe en quatre états peints. L'affichage passe de l'un à l'autre en fondu. Les vitres sont des trous : le ciel et la ville sont peints derrière la tour. Un cinéma en a un cinquième, lampes baissées, pendant le film.
- Les gens ne sont jamais peints dans les pièces : l'affichage les pose sur les places (`Spot`), entre le fond et les meubles de devant.
- Les gens reçoivent la lumière de leur pièce par une teinte, d'un quart au plus.
- Places, gestes, tenues : affichage seulement. Aucun résultat de la simulation ne change (`src/sim` ne lit rien de `src/render`).

## Qui touche quoi

| Équipe | Fichiers |
|---|---|
| Pièces | `tools/art/**` sauf `tools/art/people/` et `tools/art/places/`, `public/art/` |
| Habitants | `tools/art/people/**`, `src/render/people/**` |
| Lieux | `tools/art/places/**`, `src/render/placeView.ts`, `src/render/places/**` |
| Affichage | `src/main.ts`, `src/render/**` (hors dossiers ci-dessus), `src/ui/pointer.ts`, `tools/bench/**` |
| Interface | `src/ui/**` (hors `pointer.ts`), `src/game.ts`, `src/data/texts.ts`, `index.html`, `src/ui/fonts/` |
| Son | `src/audio/**` |

Personne ne touche `src/sim/`, `src/worker/` sauf demande écrite dans son rapport. Pas de git, pas de `npm install` d'une dépendance d'exécution. Une erreur de types dans le fichier d'une autre équipe n'est pas la sienne : la signaler, continuer.

## Règles de code

Celles du projet : identifiants et commentaires en anglais, textes du jeu en français, aucun commentaire évident, code simple qu'un débutant peut lire, pas d'abstraction inutile, `npx vue-tsc --noEmit -p .` propre sur ses fichiers. Les noms du code des maquettes sont en français et très compacts : les traduire et les aérer en portant.

## Travailler à plusieurs dans le même dossier

- Construire dans son propre dossier : `npx vite build --mode test --outDir /private/tmp/claude-501/s/992606920957/scratchpad/<équipe>/dist` ; jamais `dist` ni `dist-test`.
- Serveur éventuel sur son port (Affichage 5311, Interface 5312, Lieux 5313, Pièces 5314, Habitants 5315), arrêté à la fin.
- Captures et fichiers temporaires dans ce même dossier de travail.
- Regarder ses images, comparer aux maquettes, itérer.

## Nouvelles pour les équipes

- **Interface :** le propriétaire a donné son accord, les polices sont dans `src/ui/fonts/` en TrueType (`libre-caslon-display.ttf`, `libre-caslon-condensed.ttf`, `cabin.ttf`, et leurs licences `*-OFL.txt`). Pas de woff2 : `format('truetype')`. Ne rien télécharger d'autre.
- **Interface :** `requestBody(template, details)` dans `src/data/requestTexts.ts` remplit le texte d'une demande et gère « 1 boutique ».
