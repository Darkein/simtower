import { computed, ref, shallowRef, watch } from 'vue'
import { HALL_LEVEL_STEP, IMPATIENT_AFTER_TICKS, SHAFTS } from '../data/catalog.ts'
import { ERROR_TEXTS, HALL_FLOOR_RULE, PRIORITY_NAMES, SHAFT_NAMES, SLOT_HOURS, SLOT_NAMES, adviceText, floorName, formatMinutes, refusalText, shaftLimitRule } from '../data/texts.ts'
import type { Priorities, Priority } from '../sim/commands.ts'
import { refundFor, worksPrice } from '../sim/economy.ts'
import type { ShaftEnd } from '../render/viewApi.ts'
import type { ShaftDetail } from '../worker/protocol.ts'
import { shaftRefund } from './building.ts'
import { useStatus, useUi } from './context.ts'

export const WAIT_LIMIT = IMPATIENT_AFTER_TICKS
export const PRIORITY_OPTIONS = (['balanced', 'up', 'down'] as const satisfies Priority[]).map((value) => ({ value, name: PRIORITY_NAMES[value] }))

const stopStep = (kind: ShaftDetail['shaftKind']) => (kind === 'express' ? HALL_LEVEL_STEP : 1)

/** What a lift sheet says and changes, for the desk and for the phone. */
export function useShaft(detail: () => ShaftDetail) {
  const { game } = useUi()
  const status = useStatus()
  const spec = computed(() => SHAFTS[detail().shaftKind])
  /** An express lift only stops at halls: it grows from one possible hall to the next. */
  const step = computed(() => stopStep(detail().shaftKind))

  const configure = (change: { cars?: number; skippedFloors?: number[]; priorities?: Priorities }) => game.command({ type: 'configureShaft', shaft: detail().id, ...change })

  return {
    spec,
    isForStaff: computed(() => detail().shaftKind === 'service'),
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
    study: () => game.advise(detail().id),
    async applyAdvice() {
      const command = game.ui.advice?.command
      /** A reactive proxy cannot be sent to the worker. */
      if (command && !(await game.command(JSON.parse(JSON.stringify(command))))) game.ui.advice = undefined
    },
  }
}

/** One end of a lift, one stop up or down. */
export interface EndMove {
  id: string
  end: ShaftEnd
  direction: 'up' | 'down'
  bottom: number
  top: number
  /** Below zero when it gives money back. */
  cost: number
  cutOffRooms: number
  refusal?: string
  needsFoundation: boolean
}

/** The same as pulling the ends of a lift in the tower, for the keyboard. */
export function useEndMoves(detail: () => ShaftDetail) {
  const { game } = useUi()
  const status = useStatus()
  const quoted = shallowRef<EndMove[]>([])
  /** Asked once already: it cuts off some rooms. */
  const confirming = ref<string>()
  let lastQuote = 0

  async function quote(end: ShaftEnd, direction: 'up' | 'down'): Promise<EndMove> {
    const { id: shaft, bottom, top, shaftKind } = detail()
    const step = stopStep(shaftKind)
    const from = end === 'top' ? top : bottom
    const floor = direction === 'up' ? (Math.floor(from / step) + 1) * step : (Math.ceil(from / step) - 1) * step
    const ends = { bottom, top, [end]: floor }
    const isStretched = ends.top - ends.bottom > top - bottom
    const { cost, error, cutOffRooms } = await game.quote({ type: 'resizeShaft', shaft, ...ends })
    const isUnderHalls = shaftKind === 'express' && floor < 0
    const reason = error === 'invalid-shaft' && isStretched ? shaftLimitRule(shaftKind) : error && refusalText(error, status.value.ground)
    // The money changes all the time: it is compared later.
    const refusal = isUnderHalls ? HALL_FLOOR_RULE : error === 'not-enough-money' ? undefined : reason
    return { id: `${end}-${direction}`, end, direction, ...ends, cost, cutOffRooms, refusal, needsFoundation: error === 'needs-foundation' }
  }

  watch(() => [detail().id, detail().bottom, detail().top, game.building.value, status.value.star], async () => {
    confirming.value = undefined
    const number = ++lastQuote
    const moves = await Promise.all([quote('top', 'down'), quote('top', 'up'), quote('bottom', 'down'), quote('bottom', 'up')])
    if (number === lastQuote) quoted.value = moves
  }, { immediate: true })

  return {
    confirming,
    moves: computed(() => quoted.value.map((move) => ({
      ...move, refusal: move.refusal ?? (move.cost > 0 && move.cost > status.value.money ? ERROR_TEXTS['not-enough-money'] : undefined),
    }))),
    async apply({ id, bottom, top, cutOffRooms }: EndMove): Promise<void> {
      if (cutOffRooms > 0 && confirming.value !== id) {
        confirming.value = id
        return
      }
      await game.command({ type: 'resizeShaft', shaft: detail().id, bottom, top })
    },
  }
}
