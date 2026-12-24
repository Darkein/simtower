# The atlas in the game

- `types.ts`: the format, shared by the painting tools and the display.
- `atlas.json`: written by `node tools/art/bake.ts`, never by hand.
- `loadAtlas.ts`: loads the pages with their progress and prepares the textures. The sheets `place.<id>` are loaded when their place is shown.
- `parts.ts`: finds a part in the materials of a place. The names are in `tools/art/parts/README.md`; a missing part is left out or replaced by a plain rectangle, never by an error.
