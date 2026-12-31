# Places: containers and inputs, for team Affichage

`PlaceView` (`src/render/placeView.ts`) shows everything outside the tower. All its containers are in **screen space**: add them to the stage, never to the world of the tower, and never scale or move them.

```ts
app.stage.addChild(place.backdrop, tower.world, place.street, place.weather)
```

| Container | Contents |
|---|---|
| `backdrop` | Sky, stars, sun, moon, clouds, city or sea or peaks or dunes or hills, mist, neighbour roofs beside the ground, and the earth below the ground line. It covers the whole screen. |
| `street` | Pavement, road, vehicles in two lanes, trees, lamps: in front of the foot of the tower. |
| `weather` | Rain, snow, storm, outside the building only. |

Marks, selection and ghosts go above `street` and `weather`.

## Calls

```ts
const place = new PlaceView()

/** Once per place, and again when the building changes: a new game, a new floor. `sheet` is the atlas part `place.<id>`. */
place.showPlace(placeId, view.size, sheet)
place.setStanding(view.spans)

/** Once per frame, before app.render(). */
place.update({ tick, elapsed, speed, camera, screenWidth, screenHeight, weather, season: status?.season, groundFromBottom })
place.hasMotion = !reduceMotion
```

- `sheet: { source: TextureSource; frame: Frame }`: the page of the atlas and the frame of the part `place.<id>`. Until it is given, the place shows a plain sky.
- `camera: { x, y, zoom }`: art pixels at the top left corner of the screen, (0, 0) being the top left corner of the highest floor; `zoom` in CSS pixels per art pixel, any value. `tick` may have decimals: the light then has no steps at all.
- `standing`: the `spans` of `BuildingView`: for each level, the deepest basement first, one `{ start, end }` in cells per building that has a floor there. This is the mask of the weather, and trees keep out of it.
- `groundFromBottom` (default 230): CSS pixels between the ground line and the bottom of the screen in the normal view of the ground. The landscape is composed for that view, then goes down more slowly than the tower when the camera climbs.
- `weatherOf(placeId, tick, isStormy)` and `darkness(tick)` keep their signatures.

## Light for the tower

- `darkness(tick)`: 0 in full day, 1 in full night. Use it to fade the painted states of the rooms.
- `outsideLight(placeId, tick)`: colour of the open air (white at midday, orange at dusk, deep blue-green at night). Use it as a tint on roofs, outer walls and anything outside.

## The ground line

The pavement and the road cover the slab of floor 0 (6 pixels above the line) and nothing below it: basement 1 is seen whole. Vehicles are up to 62 pixels high and pass in front of the hall.

## The sheets

The `place.<id>` parts are not colours: the red channel is an ink number, and `src/render/places/inks.ts` gives the colour of each ink at each hour. This is what makes the light continuous with one picture instead of four. Consequences:

- never draw them with a normal sprite, never resize, filter, compress with loss or quantize them;
- load only the page of the place on screen;
- `frames.json` is written together with the sheets by `tools/art/places/index.ts`; never edit it.

After any change in `tools/art/places/` or in `inks.ts`, run `node tools/art/bake.ts` again: the page, `frames.json` and the ink numbers go together.

## Title pictures

`node tools/art/places/titles.ts src/ui/materials` writes one `place-<id>.png` per place, 284 × 400 in normal colours, for the cards of the title screen. They are not in the atlas.

## Files

| File | Contents |
|---|---|
| `inks.ts` | Every ink of the places at night, dawn, midday and dusk |
| `light.ts` | Course of the day, hours of the lamps, bad weather, seasons: computes the colours of the moment |
| `clock.ts` | The time of what moves: it follows the speed of the game |
| `viewpoint.ts` | From the camera to the screen, for the world and for the landscapes |
| `scenery.ts` | What the places share: sky, clouds, landscapes, road, traffic, lamps, neighbours |
| `city.ts`, `sea.ts`, `mountain.ts`, `desert.ts`, `oldTown.ts` | One place each. In the desert, the far landscapes are cut in strips that the hot air moves one by one. In the old town, the hills sink when the whole town is seen, an old street stands in each gap between two buildings, and the ground shows what it hides |
| `weather.ts` | Rain, snow, storm and their mask |
| `quadMesh.ts` | One draw call per plane. The same scenes are drawn in Node by `tools/art/places/pictureBrush.ts` |

To look at a place without the game: `node tools/art/places/look.ts <folder> city 1 1:40 0.2:35 1:::rain`.
