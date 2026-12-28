# People: what bake.ts expects

`tools/art/people/index.ts` exports:

```ts
import type { PaintedPerson } from '../painted.ts'
export function paintPeople(): PaintedPerson[]
```

`bake.ts` trims each picture, packs it, and writes `people` in the atlas. Identical pictures are stored once, so an activity may repeat a picture freely.

- A picture is `{ width, height, data }` in straight RGBA, 64 × 64, with the feet, the seat or the edge of the water at (32, 58).
- `anchorX` and `anchorY` are counted in the untrimmed picture. The frame offset does the rest.
- Every picture faces left and is painted in plain daylight, without shadow on the floor.

## Files

| File | Content |
|---|---|
| `heads.ts`, `bodies.ts`, `props.ts`, `children.ts`, `sleepers.ts` | Drawings in text, one letter per pixel (read by `maps.ts`) |
| `people.ts` | Who they are: shapes and colours (format in `look.ts`) |
| `gestures.ts` | Pictures of each gesture: which arms, legs, head and objects, and for how long |
| `repertoire.ts` | Who learns which gesture. This is what sets the size of the atlas |
| `swimmers.ts` | At the pool: the same swimwear for all in other colours, and the strokes of a swimmer. Figures and the staff do not learn them |
| `audience.ts` | At the cinema: everybody from behind, down to the back of the seat that hides the rest |
| `painter.ts`, then `legs.ts`, `head.ts`, `held.ts`, `bed.ts`, `childPainter.ts`, `grid.ts`, `palette.ts` | Paint one person in one picture |
| `spots.ts` | `spotsOf(type, plan)`: where people stand, sit and sleep in each room |
| `postures.ts` | Every activity, by posture: the list itself is in `src/render/people/postures.ts` |

The group of a person is a public, a named figure or a job of `src/data/staff.ts`. All the staff knows `ON_DUTY` in `repertoire.ts` (walk, wait, take a break, go on strike), and each body adds the gestures of its trade. A body with a `room` works in rooms of this kind only: the bakers, the carers and the teams of the four great places are clerks (`clerk`) in other clothes.

To add a person: an entry in `people.ts`. To add a gesture: an entry in `gestures.ts`, its name in `postures.ts`, and who knows it in `repertoire.ts`.

## Names of the activities

The spots of the rooms use these names. No body knows them all: the display replaces a missing one by another of the same posture.

| Posture | Activity | Typical room |
|---|---|---|
| Standing | `idle`, `idleFront`, `idlePocket`, `idleSide`, `calm`, `talk`, `listen`, `phone` | everywhere |
| Standing | `checkWatch`, `tired`, `openArms`, `angry` | hall, in the queue |
| Standing | `happy`, `drinkStanding`, `applaud` | café, sky bar, stage |
| Standing | `browse` (from behind, at a shelf), `readStanding` | shop, library |
| Standing | `lookAtArt`, `back` (from behind) | gallery, windows |
| Standing | `order` (from behind) | café counter |
| Standing | `present` | office, conference |
| Standing | `paint`, `sketch` (same pictures), `sculpt` | studio |
| Standing | `exercise`, `liftWeights` | garden, hotel room, apartment |
| Standing, trades | `serve`, `till`, `presentTray`, `cook`, `repair` (kneeling), `repairHigh` | café, shop, restaurant, technical |
| Standing, staff | `picket` (with a placard; tools are put down) | hall of the ground floor, on strike |
| Standing, children | `play`, `wait` | garden, apartment, library |
| Moving | `walk`, `pullSuitcase`, `wheel` (wheelchair), `trot` (children) | corridors |
| Moving, trades | `sweep`, `carryTray` | corridors, janitor |
| Seated | `sit`, `chat`, `drink`, `read`, `readPaper`, `doze`, `sulk`, `sitAngry` (same pictures as `sulk`), `sitTired`, `sitHappy` | everywhere |
| Seated | `type` | office, headquarters, coworking |
| Seated | `eat` | restaurant, café, apartment |
| Seated | `watchTv`, `slouch` | apartment, hotel |
| Seated | `watchShow` | theater, opera, conference |
| Seated | `sauna` (bare, with a towel) | spa |
| Lying | `sleep` (bed from the side, anchor on the mattress), `sleepFront` (bed from its foot, anchor on the edge of the sheet; children too) | hotel, family room, hostel, suite, apartment |
| Lying | `sleepOnFloor` (with its spare mattress, anchor on the floor) | apartment, studio |
| In water | `swim`, `bathe` (anchor on the surface) | spa, suite |
| In water | `laps` (crawl), `float` (head and shoulders), `wade` (whole, standing on the bottom 24 px lower: the pool paints its water over the legs), `splash` (children) | pool |
| From behind | `watchFilm`, `eatPopcorn`, `watchAside` (the screen is on the side; children too, but for popcorn): only what shows above a seat of `SEAT_BACK_PX`, anchor on the floor under it, so the seats can be painted in the back layer | cinema |
| From behind | `watchFromChair`: in a wheelchair, whole | cinema |
| On the edge of the pool | `poolside`, `sitPoolside`, `playPoolside` (children), in swimwear | pool |
