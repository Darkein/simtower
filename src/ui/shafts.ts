import { computed } from 'vue'
import { HALL_LEVEL_STEP, IMPATIENT_AFTER_TICKS, ROOMS, SHAFTS, STAIRS } from '../data/catalog.ts'
import { ERROR_TEXTS, PRIORITY_NAMES, SHAFT_LIMIT_RULE, SHAFT_NAMES, SLOT_HOURS, SLOT_NAMES, adviceText, floorName, formatMinutes } from '../data/texts.ts'
import { heightOf } from '../sim/building.ts'
import type { Priorities, Priority } from '../sim/commands.ts'
import { refundFor, worksPrice } from '../sim/economy.ts'
import type { ShaftDetail } from '../worker/protocol.ts'
import { shaftRefund } from './building.ts'
import { useStatus, useUi } from './context.ts'

export const WAIT_LIMIT = IMPATIENT_AFTER_TICKS
export const PRIORITY_OPTIONS = (['balanced', 'up', 'down'] as const satisfies Priority[]).map((value) => ({ value, name: PRIORITY_NAMES[value] }))

/** What a lift sheet says and changes, for the desk and for the phone. */
export function useShaft(detail: () => ShaftDetail) {
  const { game } = useUi()
  const status = useStatus()
  const spec = computed(() => SHAFTS[detail().shaftKind])
  /** An express lift only stops at halls: it grows from one possible hall to the next. */
  const step = computed(() => (detail().shaftKind === 'express' ? HALL_LEVEL_STEP : 1))

  function isTaken(fromFloor: number, toFloor: number): boolean {
    const { rooms, shafts, stairs, size } = game.building.value!
    const own = shafts.find(({ id }) => id === detail().id)
    // Just demolished: the building arrives before the end of the selection.
    if (!own) return true
    const { x } = own
    const [low, high] = [fromFloor + size.basements, toFloor + size.basements]
    const isInTheWay = (otherX: number, width: number, bottom: number, top: number) => otherX < x + spec.value.width && otherX + width > x && bottom <= high && top >= low
    return (
      rooms.some((room) => isInTheWay(room.x, ROOMS[room.type].width, room.level, room.level + heightOf(room.type) - 1)) ||
      shafts.some((shaft) => isInTheWay(shaft.x, SHAFTS[shaft.kind].width, shaft.bottom, shaft.top)) ||
      stairs.some((flight) => isInTheWay(flight.x, STAIRS.width, flight.bottom, flight.bottom + 1))
    )
  }

  function refusal(bottom: number, top: number): string | undefined {
    const { size } = game.building.value!
    if (top >= size.floors || bottom < -size.basements) return ERROR_TEXTS['out-of-bounds']
    if (top - bottom > spec.value.maxSpan) return SHAFT_LIMIT_RULE
    const isBlocked = top > detail().top ? isTaken(detail().top + 1, top) : isTaken(bottom, detail().bottom - 1)
    return isBlocked ? ERROR_TEXTS.occupied : undefined
  }

  const configure = (change: { cars?: number; skippedFloors?: number[]; priorities?: Priorities }) => game.command({ type: 'configureShaft', shaft: detail().id, ...change })

  return {
    spec,
    name: computed(() => SHAFT_NAMES[detail().shaftKind]),
    span: computed(() => `${floorName(detail().bottom)} à ${floorName(detail().top).toLowerCase()}.`),
    waiting: computed(() => {
      const { waiting } = detail()
      return waiting === 0 ? 'Personne n’attend.' : waiting === 1 ? '1 personne attend.' : `${waiting} personnes attendent.`
    }),
    slots: computed(() => detail().slotWait.map((wait, index) => ({ index, name: SLOT_NAMES[index], hours: SLOT_HOURS[index], minutes: formatMinutes(wait), wait, isLong: wait > WAIT_LIMIT, priority: detail().priorities[index] }))),
    busiest: computed(() => {
      const { busiestFloor, busiestWait } = detail()
      return busiestFloor === undefined ? undefined : `Étage le plus chargé hier : ${floorName(busiestFloor).toLowerCase()} (${formatMinutes(busiestWait)} min).`
    }),
    floors: computed(() => Array.from({ length: detail().top - detail().bottom + 1 }, (_, index) => detail().bottom + index).filter((floor) => floor % step.value === 0)),
    extensions: computed(() => {
      const { bottom, top, shaftKind } = detail()
      const higher = (Math.floor(top / step.value) + 1) * step.value
      const lower = (Math.ceil(bottom / step.value) - 1) * step.value
      const up = { id: 'extend-up', floor: higher, bottom, top: higher, refusal: refusal(bottom, higher) }
      const down = { id: 'extend-down', floor: lower, bottom: lower, top, refusal: refusal(lower, top) }
      return shaftKind === 'standard' ? [up, down] : [up]
    }),
    addPrice: computed(() => worksPrice(spec.value.costPerCar, status.value.star)),
    removeRefund: computed(() => refundFor(spec.value.costPerCar)),
    demolitionRefund: computed(() => shaftRefund(detail().shaftKind, detail().top - detail().bottom + 1, detail().cars)),
    advice: computed(() => {
      const { advice } = game.ui
      return advice?.shaft === detail().id ? { text: adviceText(advice), canApply: Boolean(advice.command) } : undefined
    }),

    setCars: (cars: number) => configure({ cars }),
    toggleFloor(floor: number) {
      const { skippedFloors } = detail()
      return configure({ skippedFloors: skippedFloors.includes(floor) ? skippedFloors.filter((other) => other !== floor) : [...skippedFloors, floor] })
    },
    setPriority(slot: number, priority: Priority) {
      const priorities: Priorities = [...detail().priorities]
      priorities[slot] = priority
      return configure({ priorities })
    },
    extend: (bottom: number, top: number) => game.command({ type: 'extendShaft', shaft: detail().id, bottom, top }),
    study: () => game.advise(detail().id),
    async applyAdvice() {
      const command = game.ui.advice?.command
      /** A reactive proxy cannot be sent to the worker. */
      if (command && !(await game.command(JSON.parse(JSON.stringify(command))))) game.ui.advice = undefined
    },
  }
}
