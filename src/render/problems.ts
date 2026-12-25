import { IMPATIENT_AFTER_TICKS, SHAFTS, roomSpec } from '../data/catalog.ts'
import type { IncidentTemplate } from '../data/requests.ts'
import type { Request } from '../sim/requestTypes.ts'
import { MAX_CARS_PER_SHAFT, RoomFlag, UNHAPPY_UNDER, type BuildingView, type GameStatus, type Snapshot } from '../worker/protocol.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import type { Queue } from './people/crowd.ts'
import type { PlacedRoom } from './placedRooms.ts'
import type { Problem, ProblemKind, ScreenRect } from './viewApi.ts'

/** A queue is a problem from this many people who lose patience, and stops being one well below the limit. */
const IMPATIENT_PEOPLE = 3
const QUEUE_CALM_AFTER_TICKS = 3

const KIND_OF_INCIDENT: Partial<Record<IncidentTemplate, ProblemKind>> = {
  brokenCar: 'breakdown', waterLeak: 'breakdown', powerCut: 'breakdown', lateDelivery: 'breakdown',
  crowd: 'wait', noiseComplaint: 'noise', inspection: 'dirt',
}

/** A problem and the part of the tower to frame, in art pixels. */
export interface TowerProblem extends Problem {
  area: ScreenRect
}

export interface Situation {
  status: GameStatus
  view: BuildingView
  rooms: readonly PlacedRoom[]
  snapshot: Snapshot | undefined
  queues: readonly Queue[]
  /** Problems shown until now: a queue does not flicker around the limit. */
  before: readonly TowerProblem[]
}

/** Everything the key board, the tower and the plan show in red, and what a technician takes care of. A room counts once, under its first problem. */
export function findProblems(situation: Situation): TowerProblem[] {
  const { status, view, rooms, queues, before } = situation
  const topLevel = view.size.floors + view.size.basements - 1
  const problems = new Map<string, TowerProblem>()
  const add = (problem: TowerProblem) => {
    if (!problems.has(problem.key)) problems.set(problem.key, problem)
  }
  const addRoom = (kind: ProblemKind, room: PlacedRoom | undefined, details?: Pick<Problem, 'incident' | 'isInHand'>) => {
    if (!room) return
    add({
      key: `room/${room.id}`, kind, x: room.cell + room.cells / 2, level: room.level, floor: room.level - view.size.basements,
      target: { kind: 'room', id: room.id }, room: room.type, ...details, area: { x: room.x, y: room.y, width: room.width, height: room.height },
    })
  }

  const incidents = status.requests.filter(({ kind }) => kind === 'incident')
  for (const request of incidents) {
    const template = request.template as IncidentTemplate
    const kind = KIND_OF_INCIDENT[template]
    const isInHand = request.repair !== undefined && request.repair !== 'nobody'
    const details = { incident: { template, request: request.id }, isInHand }
    if (template === 'brokenCar') {
      const problem = brokenCar(situation, request, topLevel)
      if (problem) add({ ...problem, ...details })
    } else if (kind) {
      const hit = roomsHit(request, rooms, status)
      // One sign where the technician goes says enough for the whole floor.
      for (const room of isInHand ? hit.slice(0, 1) : hit) addRoom(kind, room, details)
    }
  }
  for (const room of rooms) {
    if (status.roomLooks[room.id] & RoomFlag.Dirty) addRoom('dirt', room)
    if (status.roomLooks[room.id] & RoomFlag.Neglected) addRoom('breakdown', room)
  }

  const waitsBefore = new Set(before.filter(({ kind }) => kind === 'wait').map(({ key }) => key))
  for (const { key: place, level, left, right, people, impatient, longestWait } of queues) {
    const key = `queue/${place}`
    const isLong = longestWait > IMPATIENT_AFTER_TICKS && impatient >= IMPATIENT_PEOPLE
    if (!isLong && !(waitsBefore.has(key) && longestWait > QUEUE_CALM_AFTER_TICKS)) continue
    add({
      key, kind: 'wait', x: (left + right) / 2 / CELL_PX, level, floor: level - view.size.basements, minutes: longestWait, people,
      area: { x: left - 6, y: (topLevel - level) * LEVEL_PX, width: right - left + 12, height: LEVEL_PX },
    })
  }
  return [...problems.values()]
}

/** A power cut closes a floor, a noisy neighbour makes the quiet rooms of a floor unhappy, the others hit one room. */
function roomsHit({ template, room, level }: Request, rooms: readonly PlacedRoom[], { roomLooks, roomMoods }: GameStatus): PlacedRoom[] {
  const first = rooms.filter(({ id }) => id === room)
  if (template === 'powerCut') return [...first, ...rooms.filter((other) => other.level === level && other.id !== room && roomLooks[other.id] & RoomFlag.Closed)]
  if (template !== 'noiseComplaint') return first
  const isDisturbed = ({ id, type }: PlacedRoom) => {
    const { use, noise } = roomSpec(type)
    return noise === 'low' && (use === 'rental' || use === 'hotel') && roomMoods[id] < UNHAPPY_UNDER
  }
  return [...first, ...rooms.filter((other) => other.level === level && other.id !== room && isDisturbed(other))]
}

function brokenCar({ status, view, snapshot }: Situation, { shaft: id }: Request, topLevel: number): TowerProblem | undefined {
  const shaft = view.shafts.find((other) => other.id === id)
  if (!shaft || !snapshot || !status.brokenCars[id]) return undefined
  const { width } = SHAFTS[shaft.kind]
  const level = snapshot.carLevel[id * MAX_CARS_PER_SHAFT + shaft.carCount - 1]
  return {
    key: `shaft/${id}`, kind: 'breakdown', x: shaft.x + width / 2, level, floor: level - view.size.basements, target: { kind: 'shaft', id },
    area: { x: shaft.x * CELL_PX, y: (topLevel - level) * LEVEL_PX, width: width * CELL_PX, height: LEVEL_PX },
  }
}
