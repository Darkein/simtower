import { FURIOUS_AFTER_TICKS, SHAFTS, type ShaftKind } from '../data/catalog.ts'
import type { Priorities } from './commands.ts'
import { NOBODY } from './people.ts'
import { SLOTS } from './time.ts'

export const UP = 1
export const DOWN = -1
const NO_CALL = -1
export const MAX_SHAFTS = 512

export const callIndex = (level: number, direction: number) => level * 2 + (direction === UP ? 0 : 1)

export class Shaft {
  readonly id: number
  readonly kind: ShaftKind
  readonly x: number
  bottom: number
  top: number
  isDemolished = false
  /** Cars out of order, always the last ones of the shaft. */
  brokenCars = 0
  /** From 0 to WEAR.max. Missing until the first day of wear: the checksum of an older game must not change. */
  wear: number | undefined
  skippedLevels: number[] = []
  readonly levels: number
  readonly speed: number
  readonly capacity: number
  readonly maxCars: number

  carCount: number
  waitingTotal = 0
  priorities: Priorities = ['balanced', 'balanced', 'balanced', 'balanced']
  readonly served: Uint8Array

  readonly queueHead: Int32Array
  readonly queueTail: Int32Array
  readonly queueSize: Int32Array
  readonly callStart: Int32Array

  readonly carLevel: Int16Array
  readonly carDirection: Int8Array
  readonly carBoardDirection: Int8Array
  readonly carLoad: Uint8Array
  readonly carClaim: Int32Array
  readonly passengers: Int32Array
  readonly exitsAt: Uint8Array

  /** Total minutes waited and boardings, per time slot then per level, today and the day before. */
  readonly slotWait: Int32Array
  readonly slotBoardings: Int32Array
  readonly levelWait: Int32Array
  readonly levelBoardings: Int32Array

  constructor(id: number, kind: ShaftKind, x: number, bottom: number, top: number, levels: number, cars: number) {
    const spec = SHAFTS[kind]
    this.id = id
    this.kind = kind
    this.x = x
    this.bottom = bottom
    this.top = top
    this.levels = levels
    this.speed = spec.levelsPerTick
    this.capacity = spec.carCapacity
    this.maxCars = spec.maxCars
    this.carCount = cars
    this.served = new Uint8Array(levels)
    this.queueHead = new Int32Array(levels * 2).fill(NOBODY)
    this.queueTail = new Int32Array(levels * 2).fill(NOBODY)
    this.queueSize = new Int32Array(levels * 2)
    this.callStart = new Int32Array(levels * 2)
    this.carLevel = new Int16Array(spec.maxCars).fill(bottom)
    this.carDirection = new Int8Array(spec.maxCars)
    this.carBoardDirection = new Int8Array(spec.maxCars)
    this.carLoad = new Uint8Array(spec.maxCars)
    this.carClaim = new Int32Array(spec.maxCars).fill(NO_CALL)
    this.passengers = new Int32Array(spec.maxCars * spec.carCapacity).fill(NOBODY)
    this.exitsAt = new Uint8Array(spec.maxCars * levels)
    this.slotWait = new Int32Array(SLOTS.length * 2)
    this.slotBoardings = new Int32Array(SLOTS.length * 2)
    this.levelWait = new Int32Array(levels * 2)
    this.levelBoardings = new Int32Array(levels * 2)
  }

  get activeCars(): number {
    return this.carCount - this.brokenCars
  }

  /** Of all the cars. */
  get boardingsToday(): number {
    return this.slotBoardings.subarray(0, SLOTS.length).reduce((sum, value) => sum + value, 0)
  }

  /** Where the last car, the one that breaks down, is repaired: the served floor closest to it. The maintenance is done at the lowest one. */
  get repairLevel(): number {
    const carLevel = this.carLevel[this.carCount - 1]
    let nearest = this.served.indexOf(1)
    if (nearest === -1) return this.bottom
    if (this.brokenCars === 0) return nearest
    for (let level = nearest; level <= this.top; level++) {
      if (this.served[level] && Math.abs(level - carLevel) < Math.abs(nearest - carLevel)) nearest = level
    }
    return nearest
  }

  recordWait(slot: number, level: number, minutes: number): void {
    this.slotWait[slot] += minutes
    this.slotBoardings[slot]++
    this.levelWait[level] += minutes
    this.levelBoardings[level]++
  }

  /** Moves today's waiting figures into the second half of each array. */
  closeDay(): void {
    for (const figures of [this.slotWait, this.slotBoardings, this.levelWait, this.levelBoardings]) {
      const half = figures.length / 2
      figures.copyWithin(half, 0, half)
      figures.fill(0, 0, half)
    }
  }

  releaseClaim(car: number): void {
    this.carClaim[car] = NO_CALL
  }

  /** Is somebody left for this car, once the closer cars that answer the same call are full? */
  private isCallOpen(car: number, call: number, level: number): boolean {
    if (this.queueSize[call] === 0) return false
    const distance = Math.abs(this.carLevel[car] - level)
    let expected = 0
    for (let other = 0; other < this.activeCars; other++) {
      const otherDistance = Math.abs(this.carLevel[other] - level)
      const isCloser = otherDistance < distance || (otherDistance === distance && other < car)
      if (isCloser && this.carClaim[other] === call) expected += this.capacity
    }
    return expected < this.queueSize[call]
  }

  /** Returns the level the car must reach next, or -1 when it has nothing to do. */
  chooseTarget(car: number, tick: number): number {
    this.releaseClaim(car)
    if (this.waitingTotal === 0 && this.carLoad[car] === 0) return this.stayIdle(car)
    const firstDirection = this.carDirection[car] || UP
    for (const direction of firstDirection === UP ? BOTH_UP_FIRST : BOTH_DOWN_FIRST) {
      const target = this.findStop(car, direction, tick)
      if (target !== -1) {
        this.carDirection[car] = direction
        return target
      }
    }
    return this.stayIdle(car)
  }

  private stayIdle(car: number): number {
    this.carDirection[car] = 0
    this.carBoardDirection[car] = 0
    return -1
  }

  private findStop(car: number, direction: number, tick: number): number {
    const level = this.carLevel[car]
    const end = direction === UP ? this.top : this.bottom
    const isFull = this.carLoad[car] === this.capacity
    for (let stop = level; stop !== end + direction; stop += direction) {
      const call = callIndex(stop, direction)
      const hasCall = !isFull && this.isCallOpen(car, call, stop)
      if (hasCall) this.carClaim[car] = call
      if (hasCall || this.exitsAt[car * this.levels + stop] > 0) {
        this.carBoardDirection[car] = direction
        return stop
      }
    }
    if (isFull) return -1
    const turn = this.findTurn(car, direction, tick)
    if (turn === -1) return -1
    this.carClaim[car] = callIndex(turn, -direction)
    this.carBoardDirection[car] = -direction
    return turn
  }

  /** Where an idle car waits when no direction has priority: evenly spread, so that one is always near. */
  spreadLevel(car: number): number {
    return this.bottom + Math.floor(((car + 0.5) * (this.top - this.bottom + 1)) / this.activeCars)
  }

  /**
   * Farthest open call in the opposite direction, unless some call has waited too long:
   * without that exception, cars fill up at the far floors and always pass the nearer ones full.
   */
  private findTurn(car: number, direction: number, tick: number): number {
    const level = this.carLevel[car]
    const end = direction === UP ? this.top : this.bottom
    let farthest = -1
    let oldest = -1
    let oldestStart = tick - FURIOUS_AFTER_TICKS
    for (let stop = end; stop !== level - direction; stop -= direction) {
      const call = callIndex(stop, -direction)
      if (!this.isCallOpen(car, call, stop)) continue
      if (farthest === -1) farthest = stop
      if (this.callStart[call] < oldestStart) {
        oldest = stop
        oldestStart = this.callStart[call]
      }
    }
    return oldest === -1 ? farthest : oldest
  }
}

const BOTH_UP_FIRST = [UP, DOWN] as const
const BOTH_DOWN_FIRST = [DOWN, UP] as const
