# People on screen: what the display expects from `crowd.ts`

Team Habitants owns this folder. `crowd.ts` is a simple working version written by team Affichage; replace its inside, keep its outside. Everything is decided from the snapshots: nothing here may be read by `src/sim`, and nothing in `src/sim` or `src/worker` changes.

```ts
export class Crowd {
  constructor(atlas: TowerAtlas)
  /** Another game: forget everybody. */
  reset(): void
  /** After each change of the building. Rooms keep their id and their furniture. */
  showRooms(rooms: readonly PlacedRoom[], view: BuildingView): void
  /** Once per snapshot; some are skipped at high speed. Ask `isAsleep(room, tick)` who is in bed. */
  readTick(snapshot: Snapshot, peopleCount: number, tick: number): void
  /** Once per frame, never in the far view. */
  draw(frame: CrowdFrame): void
  /** People drawn in the last frame. */
  visiblePeople: number
  /** Queues with their place, their size and their longest wait: the problems and their frames come from here. */
  queues(): Queue[]
  /** A car with somebody inside has its lamp on. */
  hasRiders(car: number): boolean
  /** Where people are in a room, in art pixels from its left side: signs avoid them. */
  peopleIn(room: number): number[]
}
```

`CrowdFrame` (in `crowd.ts`) gives the two snapshots and the progress between them, the visible area, the light, the elapsed time, and the layers to fill:

| Layer | Drawn |
|---|---|
| `planes[0]` | behind the front furniture of the rooms |
| `planes[1]` | in front of it; riders of the cars and people on stairs too |
| `planes[2]` | closest to us: queues, people who walk past rooms |
| `marks` | "+n", with `addNumber` |

## Rules

- A person inside a room keeps one `Spot` as long as they stay. A spot has one person at most. The order in which spots fill differs from room to room (`hash(room.id, spot)`).
- `spot.activities` are the only gestures allowed there. A body that lacks one takes another of the same posture.
- Spots whose name starts with `staff` are for the staff, who exist on screen only: they are there when the room is lit. Spots that start with `child` are for children first.
- Nobody moves at the same time: every person has their own phase. Nobody changes place while the tower is paused.
- Tint: `PersonLight.color` never goes under three quarters of the painted color.
- When a room, a car or a queue has more people than places, the rest becomes "+n". Asleep, the people without a bed are not shown and not counted.
- Waiting: calm, then a look at the watch, then arms wide, from `lookPatience`.
- `readTick` + `draw` must stay under 3 ms at the 95th percentile with 10 000 people of whom 2 000 are visible.

A body may be chosen as you like from `atlas.bodies` (`art.group`), as long as it is stable for a person.
