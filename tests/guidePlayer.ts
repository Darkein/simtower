import { roomSpec, type RoomType } from '../src/data/catalog.ts'
import { ADVISED_RESERVE, GUIDE_STEPS, type GuideStep } from '../src/data/guide.ts'
import type { PlaceId } from '../src/data/places.ts'
import { VOCATIONS, POLICIES } from '../src/data/policies.ts'
import type { Command } from '../src/sim/commands.ts'
import { guideView } from '../src/sim/guide.ts'
import { availablePolicies } from '../src/sim/progress.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY, at, timeOfDay } from '../src/sim/time.ts'
import { ROOM_OF_STEP, floorToRaise, roomToAdvise, rubbleToClear, spotForNew, spotFor } from '../src/ui/guide/spots.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'

export interface StepLog {
  step: GuideStep
  tick: number
  money: number
  gain: number
  isAlready: boolean
}

const LONGEST_DAYS = 40

/** A beginner who does exactly what Odette says, where she shows it, and nothing else. */
export class GuidePlayer {
  readonly simulation: Simulation
  readonly log: StepLog[] = []

  constructor(place: PlaceId, seed = 1) {
    this.simulation = Simulation.create(defaultConfig(seed, place))
    this.closeNotes()
  }

  /** What she says of the place comes first. */
  private closeNotes(): void {
    while (guideView(this.simulation.world)?.note) this.apply({ type: 'guide', action: 'closeNote' })
  }

  get step(): GuideStep | undefined {
    return guideView(this.simulation.world)?.step
  }

  apply(command: Command): void {
    const error = this.simulation.apply(command)
    if (error) throw new Error(`${command.type} at step ${this.step}: ${error}`)
    this.readEvents()
  }

  run(ticks: number): void {
    for (let tick = 0; tick < ticks; tick++) this.simulation.step()
    this.readEvents()
  }

  private readEvents(): void {
    const { world } = this.simulation
    for (const event of world.events) {
      if (event.type === 'guideStep') this.log.push({ step: event.step, tick: world.tick, money: world.money, gain: event.money, isAlready: event.isAlready })
    }
    world.events = []
  }

  /** Follows the current step until it is done. */
  playStep(): void {
    this.closeNotes()
    const { simulation } = this
    const { world } = simulation
    const { step } = this
    const isOn = () => this.step === step
    if (!step) return
    switch (step) {
      case 'lift': {
        const spot = spotFor('lift', buildingView(simulation))!
        this.apply({ type: 'buildShaft', kind: 'standard', x: spot.x, bottom: spot.bottomFloor, top: spot.topFloor, cars: 2 })
        break
      }
      case 'tenants':
      case 'cafe':
      case 'janitor':
      case 'hotel':
        while (isOn()) {
          const spot = spotFor(step, buildingView(simulation))
          if (!spot && this.clearFor(ROOM_OF_STEP[step]!)) continue
          if (!spot) throw new Error(`no place shown for the step ${step}`)
          this.apply({ type: 'buildRoom', room: ROOM_OF_STEP[step]!, x: spot.x, floor: spot.bottomFloor })
        }
        break
      case 'time':
        while (isOn()) this.run(5)
        break
      case 'reviews':
        while (world.reviews.length === 0) this.run(5)
        this.apply({ type: 'seeSight', sight: step })
        break
      case 'sheet':
      case 'noise':
      case 'requests':
        this.apply({ type: 'seeSight', sight: step })
        break
      case 'stretch':
        this.stretch(guideView(world)!.progress!.goal)
        break
      case 'car': {
        const { target, progress } = guideView(world)!
        this.apply({ type: 'configureShaft', shaft: target!.id, cars: progress!.goal })
        break
      }
      case 'price':
        this.apply({ type: 'setPrice', room: guideView(world)!.target!.id, price: 'low' })
        break
      case 'star':
        while (isOn()) {
          this.growTower()
          this.run(60)
          if (world.tick > LONGEST_DAYS * TICKS_PER_DAY) throw new Error('the second star is out of reach')
        }
        break
      case 'policy':
        this.apply({ type: 'choosePolicy', policy: availablePolicies(world).find((policy) => POLICIES[policy].vocation === VOCATIONS[0])! })
    }
  }

  playAll(): void {
    while (this.step) this.playStep()
  }

  /** Clears the heap that Odette shows, then gives up what was under it when no shop touches it. */
  private clearFor(room: RoomType): boolean {
    const heap = rubbleToClear(room, buildingView(this.simulation))
    if (!heap) return false
    const target = { kind: 'heap', id: heap.id } as const
    this.apply({ type: 'demolish', target })
    const { detail } = gameStatus(this.simulation, target, 'none')
    if (detail?.kind === 'find' && detail.shops === 0) this.apply({ type: 'demolish', target })
    return true
  }

  private stretch(floor: number): void {
    const { building } = this.simulation.world
    const [shaft] = building.shafts
    this.apply({ type: 'resizeShaft', shaft: shaft.id, bottom: building.toFloor(shaft.bottom), top: floor })
  }

  /** What the card advises until the second star: what people want the most, higher once the tower is full. */
  private growTower(): void {
    const { simulation } = this
    const { world } = simulation
    const { demand, ground } = gameStatus(simulation, undefined, 'none')
    this.readEvents()
    const room = roomToAdvise(demand)
    if (!room || timeOfDay(world.tick) < at(6) || world.money < roomSpec(room).cost + ADVISED_RESERVE) return
    const building = buildingView(simulation)
    const spot = spotForNew(room, building)
    if (spot) this.apply({ type: 'buildRoom', room, x: spot.x, floor: spot.bottomFloor })
    else if (!this.clearFor(room)) this.stretch(floorToRaise(building, ground?.highestFloor)!)
  }
}

export const totalGain = GUIDE_STEPS.reduce((sum, { money }) => sum + money, 0)
