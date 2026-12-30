import { STAR_RULES, TECHNICAL_ROOM_CARS } from '../data/balance.ts'
import { roomSpec, type Public, type RoomType } from '../data/catalog.ts'
import { featOf } from '../data/feats.ts'
import { hasRoomType } from '../data/places.ts'
import {
  POLICIES, PROJECTS, PROJECT_DAYS, PROJECT_PEOPLE, VOCATIONS, type PolicyId, type Vocation,
} from '../data/policies.ts'
import { levelsOf, type Room } from './building.ts'
import { averageMorale } from './morale.ts'
import { storeyAt } from './outlines.ts'
import { PersonState } from './people.ts'
import type { World } from './world.ts'

export type ConditionName = 'population' | 'reputation' | 'security' | 'maintenance' | 'staffMorale' | 'floors' | 'people' | 'mood' | 'hotelGuests' | 'hotelRating' | 'room'

export interface Condition {
  name: ConditionName
  value: number
  goal: number
  isDone: boolean
  public?: Public
  room?: RoomType
}

const POLICY_COUNT = 3

const condition = (name: ConditionName, value: number, goal: number, details: Partial<Condition> = {}): Condition => ({
  name, value, goal, isDone: value >= goal, ...details,
})

export const reachableRooms = (world: World, type: RoomType): Room[] =>
  world.building.rooms.filter((room) => room.type === type && !room.isDemolished && room.isReachable)

export const isRoomUsed = (room: Room): boolean =>
  !room.isDemolished && room.isReachable && (roomSpec(room.type).use === 'client' || room.occupants > 0)

export function isUnlocked(world: World, type: RoomType): boolean {
  if (!hasRoomType(world.config.place, type)) return false
  const { star, policy, use } = roomSpec(type)
  if (star > world.star || (featOf(type) && !world.feats?.done.some((room) => room === type))) return false
  if (use === 'project') return type === projectType(world) && world.building.activeRooms(type).length === 0
  return !policy || world.policies.includes(policy)
}

/** The column with the most policies; when they are all different, the last one chosen decides. */
export function vocationOf(world: World): Vocation | undefined {
  const chosen = world.policies.map((policy) => POLICIES[policy].vocation)
  const count = (vocation: Vocation) => chosen.filter((other) => other === vocation).length
  return VOCATIONS.find((vocation) => count(vocation) >= 2) ?? chosen.at(-1)
}

export function projectType(world: World): RoomType | undefined {
  const vocation = vocationOf(world)
  const hasEveryPolicy = world.policies.length === POLICY_COUNT
  return vocation && hasEveryPolicy ? PROJECTS[vocation].room : undefined
}

/** Policies of the first star that still waits for a choice. */
export function availablePolicies(world: World): PolicyId[] {
  const chosenStars = world.policies.map((policy) => POLICIES[policy].star)
  const open = (Object.keys(POLICIES) as PolicyId[]).filter(
    (policy) => POLICIES[policy].star <= world.star && !chosenStars.includes(POLICIES[policy].star),
  )
  return open.filter((policy) => POLICIES[policy].star === POLICIES[open[0]].star)
}

/** Tenants of a public, wherever they are now. */
export function tenantsOf(world: World, audience: Public): number {
  return world.building.rooms.reduce((sum, room) => {
    const isTheirs = room.audience === audience && !room.isDemolished && roomSpec(room.type).use === 'rental'
    return isTheirs ? sum + room.occupants : sum
  }, 0)
}

export function tenantMood(world: World, audience: Public): number {
  const { people, building } = world
  let total = 0
  let count = 0
  for (let person = 0; person < people.count; person++) {
    const room = building.rooms[people.home[person]]
    const isTenant = people.state[person] !== PersonState.Free && room.audience === audience && roomSpec(room.type).use === 'rental'
    if (!isTenant || people.role[person] > 1) continue
    total += people.mood[person]
    count++
  }
  return count === 0 ? 0 : total / count
}

/** Conditions of the next star, or nothing after the last one. */
export function starConditions(world: World): Condition[] {
  const rule = STAR_RULES[world.star + 1]
  if (!rule) return []
  const conditions = [condition('population', world.population, rule.population), condition('reputation', world.reputation, rule.reputation)]
  if (rule.needsSecurity) conditions.push(condition('security', reachableRooms(world, 'security').length, 1))
  if (rule.needsMaintenance) {
    const cars = world.building.publicShafts.reduce((sum, { carCount }) => sum + carCount, 0)
    conditions.push(condition('maintenance', reachableRooms(world, 'technical').length * TECHNICAL_ROOM_CARS, Math.max(1, cars)))
  }
  if (rule.usedFloors) {
    const { building } = world
    const levelsAbove = (room: Room) => levelsOf(room).filter((level) => level > building.groundLevel)
    // Those of all the buildings of the place add up.
    const floors = new Set(building.rooms.filter(isRoomUsed).flatMap((room) => levelsAbove(room).map((level) => storeyAt(building, room.x, level))))
    conditions.push(condition('floors', floors.size, rule.usedFloors))
  }
  if (rule.staffMorale) conditions.push(condition('staffMorale', averageMorale(world) ?? 0, rule.staffMorale))
  return conditions
}

/** What must hold today for the site of the great work to move on. */
export function projectConditions(world: World): Condition[] {
  const vocation = vocationOf(world)
  if (!vocation) return []
  const { moods, mood = 0, hotelRating } = PROJECTS[vocation]
  const conditions = world.policies
    .filter((policy) => POLICIES[policy].vocation === vocation)
    .map((policy) => POLICIES[policy].unlocks)
    .map((room) => condition('room', reachableRooms(world, room).length, 1, { room }))
  for (const audience of moods ?? []) {
    conditions.push(condition('people', tenantsOf(world, audience), PROJECT_PEOPLE, { public: audience }))
    conditions.push(condition('mood', tenantMood(world, audience), mood, { public: audience }))
  }
  if (hotelRating) {
    const hotel = world.establishments.hotel
    const guests = hotel ? hotel.attendance[1] + hotel.attendance[2] + hotel.attendance[3] : 0
    conditions.push(condition('hotelGuests', guests, PROJECT_PEOPLE), condition('hotelRating', hotel?.rating ?? 0, hotelRating))
  }
  return conditions
}

/** Every midnight: one more day of work when all the conditions hold. */
export function advanceProject(world: World): void {
  const type = projectType(world)
  if (!type || world.finishedAt !== -1) return
  const site = reachableRooms(world, type)[0]
  if (!site || !projectConditions(world).every(({ isDone }) => isDone)) return
  world.projectDays++
  if (world.projectDays < PROJECT_DAYS) return
  world.finishedAt = world.tick
  world.events.push({ type: 'finished' })
}
