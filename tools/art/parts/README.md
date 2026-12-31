# Parts of the tower in the atlas

`parts` of `atlas.json`, by name. Every name ends with `.day` or `.night`, except those of `tools/art/places`. Prefix with `sea.`, `mountain.` or `desert.` for the materials of these places; without prefix, the city. "All" below: exists for every place.

| Name | Size | What |
|---|---|---|
| `floor`, `floor.hall`, `floor.basement` (all) | 64 × 64 | Bare floor and its slab (last 6 rows). A column at its left: put it on even cells. Windows are holes |
| `wall`, `wall.basement` (all) | 14 × 64 | Left outer face; its right side touches the first cell. Mirror it for the right |
| `roof` (all), `roof.end` (all) | 32 × 20, 12 × 28 | One cell of roof, and the left end. Both rest on the top of the floor below |
| `roof.tank`, `roof.antenna`, `roof.vent`, `roof.skylight` (all) | free | Stand on `roof`. By the sea: parasol, mast, pergola. In the mountains: chimney, weather vane, dormer. In the desert: wind tower, lantern, shade cloth, dome |
| `shaft.standard`, `shaft.express`, `shaft.service`, and `.closed` (all) | 64 or 128 × 64 | One level of a shaft; `.closed`: the cars do not stop there |
| `shaft.standard.top`, `shaft.express.top`, `shaft.service.top` (all) | 64 or 128 × 64 | Machinery, in the level above the highest one |
| `car.standard`, `car.express`, `car.service`, and `.empty`, `.broken` | 64 or 128 × 64 | `service`: the goods cabin of the staff. The floor of the car is at row 60. People stand in front of the picture |
| `stairs` (all), `stairs.rail` | 64 × 128 | One open flight over two floors, without wall or slab, laid over the rooms and the people in them. It goes up to the right: mirror it, with its rail, on every other level. The rail goes over the people who climb |
| `stairs.inner.wood`, `.glass`, `.concrete`, and their `.rail` | 64 × 128 | The flight that comes with two linked floors, laid and mirrored like `stairs`. Solid steps and no red rail: it is not one that the player buys. `innerStairsStyle` in `src/render/atlas/parts.ts` tells which rooms have which |
| `greenhouse` | 192 × 128 | Two gardens linked one above the other: posts, glass and climbing plants over both and over the slab between, behind the people |
| `greenhouse.lamps` (night only) | 192 × 128 | Its small lamps, laid over it when both gardens are open |
| `partition` (all) | 6 × 58 | Wall between two rooms that are not linked, laid over the line where they meet, behind the people |
| `hall.number.0`, `.15` ... `.75` | box of the hall | Laid over a `hall` room at the same place: its board is painted empty |
| `dirt.0`, `dirt.1`, `dirt.2` | 32 × 58 | Over a dirty room, cell by cell |
| `cooling.fan.0` to `.3`, `cooling.mist` | 50 × 50, 150 × 14 | Over a `cooling` at work, at `COOLING_FANS` of `src/render/atlas/parts.ts`: the fans turn, the mist drifts. Its states without lamps are the ones of a cooling that stopped |
| `closed`, `closed.sign` | 32 × 58, 43 × 24 | Grille over a closed room, cell by cell; the sign hangs once, in the middle, from row 8 |
| `stairwell` | 64 × 58 | One floor of an old stairwell, mirrored on every other level. It has its own walls: no bare floor is needed under it |
| `site.palace.0` to `.2`, same for `worldSeat` and `opera` | 320 × 186 | The works, from the foundations to the last scaffolding, instead of the room |

## Old buildings

These names end without `.day` or `.night`: they are painted once, in full light, and the display makes their night (`src/render/facadeView.ts`, `ruinView.ts`, `ruinLife.ts`). `.lit` is what shines, laid over at night. What is said "pale" is in light greys, to be multiplied by the color of a building: a place describes its buildings in `src/render/facades.ts` with a color, a kind of wall, a roof and a crown, without any new picture.

| Name | Size | What |
|---|---|---|
| `front.plaster`, `.brick`, `.stone`, and `.ground` | 40 × 64, pale | The front on the left of the rooms, one floor; its right side touches the first cell. `.ground` has the arch of the street. Mirror it for the right |
| `front.cellar` | 40 × 64 | The same below ground |
| `front.cracks.0` to `.2`, `front.cracks.light.*`, `front.ivy.*` | 40 (46) × 64 | Laid over a front in ruin. Ivy goes 6 pixels over the street |
| `front.window.0` to `.4`, `front.door.0` to `.4`, and `front.door.lit` (its lantern) | 40 × 64 | By `Face`: in ruin, cleaned, painted, with shutters, with flowers |
| `front.arcade` | 64 × 16, pale | Corners of the arches over the rooms of the ground floor, on even cells |
| `old.floor`, `old.floor.ground`, `old.floor.blank`, `old.cellar`, `old.cellar.clean`, `old.cellar.blank` | 64 × 64, pale but the cellars | Bare floors and their slab, like `floor`: as time left them, with open holes. `.blank` has no opening: it goes behind a find, on whole tiles |
| `old.trim` | 32 × 58 | Laid over each repaired cell: cornice, skirting, floor |
| `old.window.0`, `.1`, same for `old.door` and `old.shop` (ground floor) | 32 × 58 | What closes the hole of a repaired tile, one leaf in each cell: rubble may stop between them |
| `old.edge.<bay>.<side>.0`, `.1` (pale but in a cellar), and `.own.0`, `.1` | 32 × 58 | On a ruined cell, 0 or 1 in its tile, next to a repaired one on that side. Its floor is painted as a repaired one first: this is the ruin that covers it but for a torn edge, then bricks and the last slabs |
| `old.pier.window`, `.arch`, `.cellar` | 5 to 8 × 64, pale but the cellar | Closes the last bay before a wall without windows |
| `old.stairwell` | 64 × 58 | Over an old stairwell whose floor is repaired |
| `find.<kind>.stone` (pale), `.own`, `.lit` | 128 × 58 | A find, without any background: it is built in the wall of its floor and goes up to its cornice. In the middle of its cells |
| `find.glow` | 176 × 76 | The light around it |
| `roof.tiles.0`, `.1`, `roof.tiles.broken.*`, `roof.tiles.end` | 32 × 42, 46 × 42 | A roof of tiles, on the top of the floor below |
| `roof.balustrade`, `.end`, `roof.statue.*` | 32 × 36, 46 × 58, 20 × 58, pale | A terrace |
| `crown.<name>.wall` (pale), `.detail`, `.lit`, and `.wall.far`, `.detail.far` | `CROWNS` of `facades.ts` | What tells a building from the others over its roof. `.far`: one pixel for 8 × 8, for the far view and the plan |
| `rubble.end.0` to `.4`, `rubble.middle.*` | 64 × 58, 32 × 58 | A heap at the back of its floor: an end, cells between, then an end mirrored. At least 4 cells. The last 5 rows are free: people walk there |
| `ruin.scars.<cell>.*` (half a tile), `ruin.thing.*`, `ruin.weeds.*`, `ruin.ivy.*`, `ruin.fig`, `ruin.ray` | free | Behind and on the heaps. `ray` is white: the display gives it the color of the hour |
| `cat.<pose>.<coat>`, `pigeon.*`, `bat.*`, `puff`, `linen.*` | free | What moves. Cats look right, pigeons left |

## Rooms

- `isBasement`: painted without window, for floors below ground. Rooms that can stand anywhere have both kinds.
- `scheme`: hotel decor (4; 2 for `familyRoom`), wallpaper (5; 3 for `duplex`, with the wood and the fabrics), look of a `hostel` (2), and for `hall` the place: 0 city, 1 sea, 2 mountain, 3 desert. `hall` plan 0 is for the 15th floor and above, without reception, plan 1 for the ground floor. There, keep the floor free from x 168 to 264: the queue of the reception stands there.
- To fade between lit and unlit, or between day and night, put the picture that goes away on top and fade only that one: the holes of an unlit room are always inside those of the lit one.
- `café` and `parking` have letters: do not mirror them. Every other room can be mirrored, with its spots: `mirrored` in `tools/art/rooms/design.ts` and in `tools/art/people/spots.ts` make the second plan of `spa`, `skyBar` and `breakRoom`.
- Spots whose name starts with `staff` are for the team of the room, the most telling one first. In `janitor`, `technical` and `breakRoom` the staff takes ordinary spots. Those that start with `picket`, in the hall of the ground floor, are for a strike. Those that start with `child` are for children. Plane 0 is behind counters and tables, 2 in front of everything.
