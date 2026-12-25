# Places: what bake.ts expects

`tools/art/places/index.ts` exports:

```ts
import type { PaintedPlaces } from '../painted.ts'
export function paintPlaces(): PaintedPlaces
```

Each picture (straight RGBA, at most 2048 × 2048) is trimmed, packed and added to `parts` of the atlas under its name. Start the names with `place.` to keep them apart from the tower's.

## What is painted here

One sheet of ink numbers per place, `place.city`, `place.sea` and `place.mountain`; see `src/render/places/README.md`. `paintPlaces` also writes `src/render/places/frames.json`, the position of each picture in its sheet. `titles.ts` paints the cards of the title screen and `look.ts` shows a place at four hours without a browser.

The mountains are a small terrain: `terrain.ts` raises arêtes, lights the ground from the left and draws it from the back to the front; `massif.ts` gives the crests of each plane and decides where rock, snow, forest and air go.
