# People on screen: what the display expects from `crowd.ts`

| File | Content |
|---|---|
| `crowd.ts` | Gives everybody a place, a gesture and a light |
| `casting.ts` | Who looks like whom |
| `staff.ts` | Those at the places of a team, employees or not, and their rounds |
| `postures.ts` | Every activity by posture, and what replaces one that a body has not learnt |
| `light.ts` | Tints |

Everything is decided from the snapshots: nothing here may be read by `src/sim`, and nothing in `src/sim` or `src/worker` changes.

```ts
export class Crowd {
  constructor(atlas: TowerAtlas)
  /** Another game: forget everybody. */
  reset(): void
  /** After each change of the building. Rooms keep their id and their furniture. */
  showRooms(rooms: readonly PlacedRoom[], view: BuildingView): void
  /** The mood of the rooms shows in some postures; strikers come from `pickets`. */
  showStatus(status: GameStatus): void
  /** Once per snapshot; some are skipped at high speed. Ask `isAsleep(room, tick)` who is in bed. */
  readTick(snapshot: Snapshot, peopleCount: number, tick: number): void
  /** Once per frame, never in the far view. */
  draw(frame: CrowdFrame): void
  /** In the far view, instead of `draw`. */
  forgetPositions(): void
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
| `planes[1]` | in front of it; riders of the cars too |
| `planes[2]` | queues, lines at the desk, people who walk past rooms |
| `planes[3]` | closest to us: people on stairs, between the steps and the rail, with a dark outline |
| `marks` | "+n", with `addNumber` |

## Rules

- A person inside a room keeps one `Spot` as long as they stay. A spot has one person at most. The order in which spots fill differs from room to room (`hash(room.id, spot)`).
- `spot.activities` are the only gestures allowed there. A body that lacks one takes another of the same posture. Beds, water, sauna, games and the seats of a cinema have no replacement: whoever has not learnt them goes elsewhere, or counts in "+n".
- Nobody looks like somebody in the same room or in the nearest one on each side. A twin changes as it comes in, even while the player is watching. Out of sight, people also differ from those two rooms away, above and below. The first riders of a car all differ too. Figures always keep their own body.
- Spots whose name starts with `staff` are for the team of the room. An employee who comes in takes the first free one that suits their clothes, walks there, and walks out from there. When none is left, they take an ordinary place.
- An employee keeps the same body all day long: it only changes on the way to a place, for a trade that nobody has there yet, or for a twin.
- Rooms without a team in `TEAMS` (headquarters, great projects) and stages have staff on screen only, there when the room is lit. At the opera they are musicians, `MUSICIANS` in `staff.ts`.
- From time to time those at such places swap them, bring a tray to a table or take a few steps.
- Cleaners, technicians and guards `InRoom` in a room that is neither theirs nor a break room are at work there: they stand in front of the furniture and take nobody's place.
- Visitors `InRoom` in a hall of the ground floor wait at the desk, one behind the other where the simulation puts them. Six are drawn, the others become "+n". The queues of the elevators stop before them.
- Spots that start with `picket` are for strikers, in the first hall of the ground floor. Nobody is there in the simulation.
- Spots that start with `child` are for the children who come with seven family members out of ten. A child is drawn beside the parent elsewhere, is not counted, and is not shown asleep. In a family room, two of the guests are children: they have a kind of their own (`CHILD_KIND`), take these spots first, and sleep there.
- On stairs, where somebody is across the stairwell depends on their height only (`climbedShare`), as flights go right from even levels and left from odd ones.
- About once a minute, everybody awake may go to another free spot of the same storey and plane: 45 % do when standing, 15 % when seated.
- Nobody walks between two spots of different `area`: the upper galleries of a tall room are on both sides of a void.
- While a film is on (`PlacedRoom.show`), nobody of that cinema gets up. The audience is seen from behind: dark, with an outline lit by the screen.
- A wheelchair stays on the flat: never at a spot with `isRaised`, nor in a row of a cinema, where a free place waits for it at the end of the last one.
- In a room with a mood of 80 or more, or under 40, about a third of the people show it.
- Nobody moves at the same time: every person has their own phase. Nobody changes place while the tower is paused.
- Tint: `PersonLight.color` never goes under three quarters of the painted color, except in the dark of a cinema.
- When a room, a car or a queue has more people than places, the rest becomes "+n". Asleep, the people without a bed are not shown and not counted: homes have a bed or a spare mattress for everybody, hotels do not.
- A queue stops at the next shaft, served or not, and at the upper levels of a room of several floors. Nobody is drawn in front of those levels: people fade at the edges.
- Nobody is drawn in a closed room.
- Waiting: calm, then a look at the watch, then arms wide, from `lookPatience`.
- `readTick` + `draw` must stay under 3 ms at the 95th percentile with 10 000 people of whom 2 000 are visible.

