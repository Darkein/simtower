import type { Body } from '../atlas/loadAtlas.ts'
import type { Spot } from '../atlas/types.ts'
import { hash } from '../hash.ts'
import type { PlacedRoom } from '../placedRooms.ts'
import { gesturesFor, postureOf } from './postures.ts'

/** They think of moving this often, and do it about every other time. */
const ROUND_MS = 30_000
const VISIT_MS = 6000
const PACE_PX = 12
/** Closer to the end of the room than this, they would stand in the next one. */
const WALL_PX = 8
const TRAY_DISTANCE_PX = 15
/** Between two places further apart than this, there are stairs. */
export const SAME_FLOOR_PX = 10
export const STROLL_PX_PER_SECOND = 40

/** A gesture that only people of the right trade know, for the places where the spot itself does not tell. */
const TRADES: Partial<Record<PlacedRoom['type'], string>> = { janitor: 'sweep', technical: 'repair', security: 'openArms', spa: 'sweep' }
/** Another gesture that tells the trade: cooks can serve too, but not at a counter. */
const TRADE_OF: Record<string, string> = { idleFront: 'openArms', serve: 'till' }

/** Nobody of the staff plays at the opera: these have dark clothes, and are not dressed for a trade. */
export const MUSICIANS = ['greenSuit', 'executive2', 'executive4', 'executive7', 'executive8', 'executive9', 'redStole', 'artist2']

/** Exists on screen only. */
export interface StaffMember {
  body: Body
  spot: Spot
  /** In the room, in art pixels. */
  x: number
  y: number
  /** -1 or 1 while walking. */
  direction: number
  round: number
  /** Away from their place, until this time. */
  visit: { x: number; until: number; hasTray: boolean } | undefined
}

/** One person per place, of the right trade, whom nobody nearby looks like. A twin next door is better than a cook at the reception. */
export function hireStaff({ type }: PlacedRoom, spots: readonly Spot[], candidates: readonly Body[], nearby: readonly Body[], start: number): StaffMember[] {
  const team = new Set<Body>()
  return spots.flatMap((spot, index) => {
    const trade = TRADES[type] ?? TRADE_OF[spot.activities[0]] ?? spot.activities[0]
    const inOrder = candidates.map((_, step) => candidates[(start + index + step) % candidates.length])
    const skilled = inOrder.filter(({ gestures }) => gestures.has(trade))
    const isNew = (each: Body) => !team.has(each) && !nearby.includes(each)
    const expert = skilled.find((each) => isNew(each) && each.gestures.has(spot.activities[0]))
    const body = expert ?? skilled.find(isNew) ?? skilled.find((each) => !team.has(each)) ?? inOrder.find((each) => !team.has(each)) ?? inOrder[0]
    if (!body) return []
    team.add(body)
    return [{ body, spot, x: spot.x, y: spot.y, direction: 0, round: -1, visit: undefined }]
  })
}

/** Two of them change places, a waiter goes to a table, the others take a few steps. `guests`: where visitors are. */
export function moveStaff(team: readonly StaffMember[], { id, width }: PlacedRoom, clock: number, step: number, guests: () => readonly number[]): void {
  team.forEach((member, index) => {
    const phase = hash(id, 40 + index)
    const round = Math.floor((clock + (phase % ROUND_MS)) / ROUND_MS)
    if (member.round !== round) {
      const isFirst = member.round === -1
      member.round = round
      if (!isFirst && !member.visit && hash(phase, round) % 2 === 0) startRound(member, team, hash(phase, round + 1), clock, width, guests)
    }
    if (member.visit && clock > member.visit.until) member.visit = undefined
    walk(member, step)
  })
}

function startRound(member: StaffMember, team: readonly StaffMember[], choice: number, clock: number, roomWidth: number, guests: () => readonly number[]): void {
  const { body, spot } = member
  if (postureOf(spot.activities[0]) === 'seated') return
  const canReplace = (one: StaffMember, other: StaffMember) => one.spot.activities.some((activity) => other.body.gestures.has(activity))
  const partner = team.find((other) => other !== member && !other.visit && Math.abs(other.spot.y - spot.y) <= SAME_FLOOR_PX && other.spot.plane === spot.plane
    && postureOf(other.spot.activities[0]) !== 'seated' && canReplace(member, other) && canReplace(other, member))
  if (partner) {
    member.spot = partner.spot
    partner.spot = spot
    return
  }
  if (body.gestures.has('carryTray')) {
    const tables = guests()
    if (tables.length > 0) {
      const table = tables[choice % tables.length]
      const x = table + (table > spot.x ? -TRAY_DISTANCE_PX : TRAY_DISTANCE_PX)
      member.visit = { x, until: clock + VISIT_MS + (Math.abs(x - spot.x) / STROLL_PX_PER_SECOND) * 1000, hasTray: true }
      return
    }
  }
  const step = choice % 2 === 0 ? PACE_PX : -PACE_PX
  const isInside = spot.x + step > WALL_PX && spot.x + step < roomWidth - WALL_PX
  member.visit = { x: spot.x + (isInside ? step : -step), until: clock + VISIT_MS, hasTray: false }
}

function walk(member: StaffMember, step: number): void {
  const target = member.visit?.x ?? member.spot.x
  const distance = target - member.x
  if (Math.abs(distance) <= step || distance === 0) {
    member.x = target
    member.y = member.spot.y
    member.direction = 0
    return
  }
  member.direction = Math.sign(distance)
  member.y += ((member.spot.y - member.y) * step) / Math.abs(distance)
  member.x += member.direction * step
}

const TRAY = ['carryTray']
const WITH_TRAY = ['presentTray']
const WALK = ['walk']

export function gestureOfStaff({ body, spot, visit, direction }: StaffMember, choice: number) {
  const activities = direction !== 0 ? (visit?.hasTray ? TRAY : WALK) : visit?.hasTray ? WITH_TRAY : spot.activities
  const gestures = gesturesFor(body, activities)
  return gestures[choice % gestures.length]
}
