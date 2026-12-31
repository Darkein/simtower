# Places: what bake.ts expects

`tools/art/places/index.ts` exports:

```ts
import type { PaintedPlaces } from '../painted.ts'
export function paintPlaces(): PaintedPlaces
```

Each picture (straight RGBA, at most 2048 × 2048) is trimmed, packed and added to `parts` of the atlas under its name. Start the names with `place.` to keep them apart from the tower's.

## What is painted here

One sheet of ink numbers per place, `place.city`, `place.sea`, `place.mountain`, `place.desert` and `place.oldTown`; see `src/render/places/README.md`. `paintPlaces` also writes `src/render/places/frames.json`, the position of each picture in its sheet. `titles.ts` paints the cards of the title screen, one file per picture in `titles/` with their walls, windows, awnings and passers-by in `titles/kit.ts`, and `look.ts` shows a place at four hours without a browser.

The mountains are a small terrain: `terrain.ts` raises arêtes, lights the ground from the left and draws it from the back to the front; `massif.ts` gives the crests of each plane and decides where rock, snow, forest and air go.

The dunes are the same kind of terrain: `erg.ts` lays each dune along its crest, gentle on the side of the wind and steep behind it, then cuts the far planes in strips for the trembling air.

The Italian hills are again this terrain, in `hills.ts`: round bumps, cut in fields whose crop decides the inks, with cypresses along the white roads. `undertown.ts` paints what lies under the old town, for the views where the town is only a strip.
