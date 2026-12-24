# The atlas in the game

- `types.ts`: the format, shared by the painting tools and the display.
- `atlas.json`: written by `node tools/art/bake.ts`, never by hand.
- `loadAtlas.ts`: `PlaceSheets` loads a sheet `place.<id>` when its place is shown, the first one before anything else for the title screen; `loadTowerAtlas` then loads the other pages with their progress and prepares the textures.
- `parts.ts`: finds a part in the materials of a place. The names are in `tools/art/parts/README.md`; a missing part is left out or replaced by a plain rectangle, never by an error.
