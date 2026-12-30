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
| `rubble.end`, `rubble.0` to `.2` | 32 × 58 | One cell of a heap: its left end, mirrored at the right, and the pieces between. The gloom behind the pile is painted in it. Provisional |
| `find.fresco`, `find.fireplace`, `find.vault`, `find.glow` | 128 × 58, 192 × 90 | What was under a heap, in the middle of its cells, and the light around it. The night changes nothing. Provisional |
| `stairwell` | 64 × 58 | One floor of an old stairwell, over the bare floor, mirrored on every other level. Provisional |
| `site.palace.0` to `.2`, same for `worldSeat` and `opera` | 320 × 186 | The works, from the foundations to the last scaffolding, instead of the room |

## Rooms

- `isBasement`: painted without window, for floors below ground. Rooms that can stand anywhere have both kinds.
- `scheme`: hotel decor (4; 2 for `familyRoom`), wallpaper (5; 3 for `duplex`, with the wood and the fabrics), look of a `hostel` (2), and for `hall` the place: 0 city, 1 sea, 2 mountain, 3 desert. `hall` plan 0 is for the 15th floor and above, without reception, plan 1 for the ground floor. There, keep the floor free from x 168 to 264: the queue of the reception stands there.
- To fade between lit and unlit, or between day and night, put the picture that goes away on top and fade only that one: the holes of an unlit room are always inside those of the lit one.
- `café` and `parking` have letters: do not mirror them. Every other room can be mirrored, with its spots: `mirrored` in `tools/art/rooms/design.ts` and in `tools/art/people/spots.ts` make the second plan of `spa`, `skyBar` and `breakRoom`.
- Spots whose name starts with `staff` are for the team of the room, the most telling one first. In `janitor`, `technical` and `breakRoom` the staff takes ordinary spots. Those that start with `picket`, in the hall of the ground floor, are for a strike. Those that start with `child` are for children. Plane 0 is behind counters and tables, 2 in front of everything.
