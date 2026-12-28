import { roomSpec, type Public } from '../data/catalog.ts'
import { FEATS, FEAT_ROOMS, type Feat, type FeatRoom } from '../data/feats.ts'
import type { World } from './world.ts'

export interface FeatState {
  room: FeatRoom
  /** At the last midnight. */
  value: number
  goal: number
  isDone: boolean
}

/** Everybody who lives or sleeps in the tower. */
const countPeople = (world: World, publics: readonly Public[]): number =>
  world.building.rooms.reduce((sum, room) => (!room.isDemolished && room.audience && publics.includes(room.audience) ? sum + room.occupants : sum), 0)

function measure(world: World, feat: Feat): number {
  switch (feat.kind) {
    case 'people':
      return countPeople(world, feat.publics)
    case 'clients':
      return world.building.rooms.reduce((sum, room) => (room.type === feat.room ? sum + room.clientsToday : sum), 0)
    case 'requests':
      return world.satisfiedRequests ?? 0
  }
}

/** Counted from the star of the museum on. */
export function noteSatisfied(world: World): void {
  if (world.star >= roomSpec('museum').star) world.satisfiedRequests = (world.satisfiedRequests ?? 0) + 1
}

export const featStates = (world: World): FeatState[] => FEAT_ROOMS.map((room) => ({
  room, value: world.feats?.values[room] ?? measure(world, FEATS[room]), goal: FEATS[room].goal, isDone: world.feats?.done.includes(room) ?? false,
}))

/**
 * At midnight, before the counts of the day start again and before a new star. What is done stays done.
 * Says at once every place that opens. One that still waits for its star is announced with it.
 */
export function reviewFeats(world: World): void {
  const values = Object.fromEntries(FEAT_ROOMS.map((room) => [room, measure(world, FEATS[room])])) as Record<FeatRoom, number>
  const before = world.feats?.done ?? []
  const added = FEAT_ROOMS.filter((room) => !before.includes(room) && values[room] >= FEATS[room].goal)
  world.feats = { values, done: [...before, ...added] }
  const opened = added.filter((room) => roomSpec(room).star <= world.star)
  if (opened.length > 0) world.events.push({ type: 'feat', rooms: opened })
}
