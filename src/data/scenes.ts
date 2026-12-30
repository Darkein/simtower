import type { Command } from '../sim/commands.ts'
import { Simulation } from '../sim/simulation.ts'
import { ROOMS, type RoomType } from './catalog.ts'
import type { Place } from './places.ts'
import { TEAMS } from './staff.ts'

export interface StressOptions {
  blocks: number
  floors: number
}

const DEFAULT_STRESS: StressOptions = { blocks: 1, floors: 60 }
const BLOCK_WIDTH = 140
const HALL_X = 46
const PEOPLE_PER_60_FLOORS = 10_250
const ZONE_FLOORS = 15
const STRESS_ROOMS_PER_FLOOR: RoomType[] = [
  'headquarters', ...Array<RoomType>(13).fill('office'), ...Array<RoomType>(4).fill('apartment'), 'cafe', 'shop',
]

/**
 * Benchmark tower, wider than any real place. One block of 60 floors holds 10 000 people and its staff,
 * with one elevator zone every 15 floors; blocks stand side by side.
 */
export function createStressTower(seed: number, { blocks, floors }: StressOptions = DEFAULT_STRESS): Simulation {
  const place: Place = {
    id: 'city', upkeepPercent: 100, width: BLOCK_WIDTH * blocks, floors, basements: 0, hallX: HALL_X, favoredPercent: {}, localVocation: 'business', streetNoiseUpTo: 0, opensAfter: 0,
  }
  const maxPeople = Math.round((PEOPLE_PER_60_FLOORS * blocks * floors) / 60)
  const simulation = Simulation.create({
    place, seed, maxPeople, money: 1_000_000_000, star: 5, demandPercent: 1_000_000, hasTutorial: false,
  })
  for (const policy of ['innovation', 'connectedTower', 'businessDistrict'] as const) simulation.apply({ type: 'choosePolicy', policy })
  for (let block = 0; block < blocks; block++) {
    for (const command of stressBlock(block * BLOCK_WIDTH, floors)) {
      const error = simulation.apply(command)
      if (error) throw new Error(`${error} ${JSON.stringify(command)}`)
    }
  }
  const { building, staffing } = simulation.world
  for (const { id, level } of building.activeRooms('hall')) {
    if (level === building.groundLevel) simulation.apply({ type: 'setTeam', room: id, size: TEAMS.hall!.max! })
  }
  // The measures must not depend on a strike or on a breakdown.
  staffing!.calmUntil = Number.MAX_SAFE_INTEGER
  return simulation
}

function stressBlock(origin: number, floors: number): Command[] {
  const commands: Command[] = []
  const zones = Math.ceil(floors / ZONE_FLOORS)
  for (let zone = 0; zone < zones; zone++) {
    const bottom = zone * ZONE_FLOORS
    const top = Math.min(bottom + ZONE_FLOORS, floors - 1)
    const firstX = origin + (zone % 2 === 0 ? 70 : 76)
    const isEntrance = origin === 0 && zone === 0
    if (!isEntrance) commands.push({ type: 'buildRoom', room: 'hall', x: origin + HALL_X, floor: bottom })
    for (let column = 0; column < 3; column++) {
      commands.push({ type: 'buildShaft', kind: 'standard', x: firstX + column * 2, bottom, top, cars: 8 })
    }
  }
  if (zones > 1) {
    const top = (zones - 1) * ZONE_FLOORS
    for (const x of [58, 62, 66]) commands.push({ type: 'buildShaft', kind: 'express', x: origin + x, bottom: 0, top, cars: 8 })
  }
  for (let floor = 0; floor < floors - 1; floor++) {
    commands.push({ type: 'buildStairs', x: origin + (floor % 2 === 0 ? 56 : 44), floor })
  }
  for (let floor = 0; floor < floors; floor++) {
    let left = 0
    let right = 82
    for (const room of STRESS_ROOMS_PER_FLOOR) {
      if (floor === 0 && ROOMS[room].floors === 'above') continue
      const { width } = ROOMS[room]
      const fitsLeft = left + width <= 44
      commands.push({ type: 'buildRoom', room, x: origin + (fitsLeft ? left : right), floor })
      if (fitsLeft) left += width
      else right += width
    }
  }
  return commands
}
