import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ROOMS, SHAFTS, STAIRS, type RoomType } from '../../data/catalog.ts'
import { FIGURE_TEXTS, atFloor, fewerVisitors, formatCount, formatMoney } from '../../data/texts.ts'
import { ADVISED_RESERVE, GUIDE_STEPS, type GuideStep, type Sight } from '../../data/guide.ts'
import { PLACES } from '../../data/places.ts'
import { ADVISED_ROOM_NAMES, BAKERY_TEXTS, CLEAR_FIRST, GUIDE_TEXTS, MARK_LABELS, NOVELTY_TEXTS, STAR_ADVICE, STRANDED_TEXTS } from '../../data/guideTexts.ts'
import { heightOf } from '../../sim/building.ts'
import type { Target } from '../../sim/commands.ts'
import { worksPrice } from '../../sim/economy.ts'
import type { BuildingView, HeapView } from '../../worker/protocol.ts'
import { useStatus, useUi } from '../context.ts'
import { celebration, moment, type Celebration } from './celebrations.ts'
import { ROOM_OF_STEP, floorToRaise, hasEmptyBuilding, roomToAdvise, rubbleToClear, spotFor, spotForNew, tallestLift, type Spot } from './spots.ts'

export interface GuideCardContent {
  /** Changes with what Odette says. */
  key: string
  from: string
  title: string
  /** What to do, in full. */
  todo: string
  /** The same in one short line. */
  reminder: string
  why?: string
  /** « 1 sur 3 ». */
  progress?: string
  reward?: string
  isNote: boolean
  /** The step that has just been passed: the card shows its stamp for a moment. */
  stamp?: Celebration
}

const SIGHTS: readonly Sight[] = ['sheet', 'reviews', 'noise', 'requests']
const READING_MS = 4000

/** The card that the player has seen in full. Its place in the tower means nothing before. */
export const readCard = ref<string>()
/** On a small screen, the unfolded card hides the tower. */
export const isCardOverTower = ref(false)

export function useGuide() {
  const { game, view } = useUi()
  const status = useStatus()
  const guide = computed(() => status.value.guide)
  const isActive = computed(() => guide.value !== undefined && !guide.value.isStopped)
  const step = computed(() => (isActive.value ? guide.value?.step : undefined))
  const note = computed(() => (isActive.value ? guide.value?.note : undefined))
  const isTouch = computed(() => view.input.value === 'touch')

  const wantedRoom = computed(() => (step.value === 'star' ? roomToAdvise(status.value.demand) : undefined))
  /** Until the second star: what to do now. */
  const starAdvice = computed((): keyof typeof STAR_ADVICE | undefined => {
    if (step.value !== 'star' || !game.building.value) return undefined
    const room = wantedRoom.value
    if (!room) return 'wait'
    const { money, star, ground } = status.value
    const canPay = (type: RoomType) => money >= worksPrice(ROOMS[type].cost, star) + ADVISED_RESERVE
    if (!canPay(room)) return 'save'
    if (spotForNew(room, game.building.value)) return 'build'
    if (rubbleToClear(room, game.building.value)) return 'clear'
    if (floorToRaise(game.building.value, ground?.highestFloor) !== undefined) return 'full'
    if (hasEmptyBuilding(game.building.value)) return 'elsewhere'
    if (!ground || ground.highestFloor >= game.building.value.size.floors - 1) return 'wide'
    return canPay('foundation') ? 'foundation' : 'save'
  })
  const advisedRoom = computed((): RoomType | undefined => (starAdvice.value === 'foundation' ? 'foundation' : starAdvice.value === 'build' ? wantedRoom.value : undefined))

  /** Rubble takes the place of what the step asks for. */
  const heapToClear = computed((): HeapView | undefined => {
    const building = game.building.value
    const room = starAdvice.value === 'clear' ? wantedRoom.value : step.value && ROOM_OF_STEP[step.value]
    return building && room && !spotForNew(room, building) ? rubbleToClear(room, building) : undefined
  })

  /** The floor that one end of the elevator has to reach: asked by the step, or by a room built out of reach. */
  const floorToReach = computed((): number | undefined => {
    if (!step.value || note.value || !game.building.value) return undefined
    const { progress, strandedFloor } = guide.value!
    if (step.value === 'stretch') return progress!.goal
    if (starAdvice.value === 'full') return floorToRaise(game.building.value, status.value.ground?.highestFloor)
    return strandedFloor
  })
  /** The player can only let the time run, or has just started it. */
  const isWaiting = computed(() => guide.value?.isWaiting || (step.value === 'time' && game.ui.speed > 0))

  function stepCard(current: GuideStep): GuideCardContent {
    const { index, progress, isRepeated, strandedFloor } = guide.value!
    const { title, why, ...texts } = GUIDE_TEXTS[current]
    const pick = (text: string, touchText: string | undefined) => (isTouch.value && touchText) || text
    let todo = pick(texts.todo, texts.touchTodo)
    let reminder = pick(texts.reminder, texts.touchReminder)
    if (strandedFloor !== undefined) {
      todo = pick(STRANDED_TEXTS.todo, STRANDED_TEXTS.touchTodo)
      reminder = STRANDED_TEXTS.reminder
    } else if (current === 'cafe' && game.building.value?.rooms.some(({ type }) => type === 'bakery')) {
      ({ todo, reminder } = BAKERY_TEXTS)
    } else if (isWaiting.value && texts.waiting) {
      todo = pick(texts.waiting, texts.touchWaiting)
      reminder = texts.waitingReminder!
    } else if (heapToClear.value && !starAdvice.value) {
      reminder = CLEAR_FIRST.reminder
      todo += ` ${CLEAR_FIRST.todo}`
    } else if (starAdvice.value) {
      reminder = STAR_ADVICE[starAdvice.value]
      todo += ` ${reminder}`
    }
    const fill = (text: string) => text
      .replace('{goal}', String(progress?.goal)).replace('{floor}', atFloor(strandedFloor ?? 0)).replace('{room}', ADVISED_ROOM_NAMES[wantedRoom.value ?? ''] ?? '')
    const isCounted = progress && current !== 'stretch'
    return {
      key: `step/${index}`, isNote: false, title, why, todo: fill(todo), reminder: fill(reminder),
      from: `${FIGURE_TEXTS.odette.name}, étape ${index + 1} sur ${GUIDE_STEPS.length}`,
      progress: isCounted ? `${formatCount(progress.value)} sur ${formatCount(progress.goal)}` : undefined,
      reward: isRepeated ? undefined : `Gain : ${formatMoney(GUIDE_STEPS[index].money)}${current === 'janitor' ? `, ${FIGURE_TEXTS.odette.bonus.toLowerCase()}` : ''}`,
    }
  }

  const card = computed((): GuideCardContent | undefined => {
    const stamp = celebration.value?.step ? celebration.value : undefined
    if (stamp) {
      const { title, note: word, id, gain, from } = stamp
      return { key: `stamp/${id}`, from, title, todo: word!, reminder: word!, reward: `+${formatMoney(gain)}`, isNote: false, stamp }
    }
    if (note.value) {
      const { title, body, line } = NOVELTY_TEXTS[note.value]
      const fill = (text: string) => text.replace('{fewerVisitors}', fewerVisitors(status.value)).replace('{gift}', formatMoney(PLACES[status.value.place].finds?.gift ?? 0))
      return { key: `note/${note.value}`, from: FIGURE_TEXTS.odette.name, title, todo: fill(body), reminder: fill(line), isNote: true }
    }
    return step.value && stepCard(step.value)
  })

  /** The tool in hand builds what the step asks for. */
  const isToolAsked = computed(() => {
    const { tool } = game.ui
    if (step.value === 'lift') return tool?.kind === 'shaft'
    if (!step.value || tool?.kind !== 'room') return false
    return tool.room === ROOM_OF_STEP[step.value] || tool.room === advisedRoom.value || (step.value === 'tenants' && tool.room === 'apartment')
  })

  const act = (action: 'skip' | 'stop' | 'resume' | 'closeNote') => game.command({ type: 'guide', action })
  return {
    guide, isActive, step, note, card, advisedRoom, starAdvice, heapToClear, floorToReach, isToolAsked, act,
    /** One line to keep in sight while a panel hides the card. What has just succeeded is said first. */
    reminder: computed(() => {
      if (note.value || !step.value || celebration.value || moment.value !== undefined) return undefined
      const { reminder: text, progress } = stepCard(step.value)
      return { text, progress }
    }),
  }
}

export interface GuideMark extends Spot {
  label?: string
  /** Not a place to build yet. */
  isRubble?: boolean
}

/** Where the step happens in the tower: a place to build, or what is already there. */
export function useGuideMark() {
  const { game, view } = useUi()
  const { guide, step, note, isToolAsked, heapToClear, floorToReach } = useGuide()

  function areaOf({ kind, id }: Target, { rooms, shafts, stairs, heaps, size }: BuildingView): Spot | undefined {
    const spot = (x: number, width: number, bottom: number, top: number) => ({ x, width, bottomFloor: bottom - size.basements, topFloor: top - size.basements })
    if (kind === 'room') {
      const room = rooms.find((other) => other.id === id)
      return room && spot(room.x, ROOMS[room.type].width, room.level, room.level + heightOf(room.type) - 1)
    }
    if (kind === 'heap') {
      const heap = heaps?.find((other) => other.id === id)
      return heap && spot(heap.x, heap.width, heap.level, heap.level)
    }
    if (kind === 'shaft') {
      const shaft = shafts.find((other) => other.id === id)
      return shaft && spot(shaft.x, SHAFTS[shaft.kind].width, shaft.bottom, shaft.top)
    }
    const flight = stairs.find((other) => other.id === id)
    return flight && spot(flight.x, STAIRS.width, flight.bottom, flight.bottom + 1)
  }

  /** The floors to add to the elevator. A finger has to touch it first: its handles only show then. */
  function areaToPull(building: BuildingView, floor: number): GuideMark | undefined {
    const lift = tallestLift(building)
    if (!lift) return undefined
    const { selected } = game.ui
    const isChosen = selected?.kind === 'shaft' && selected.id === lift.id
    if (view.input.value === 'touch' && !isChosen) return { ...areaOf({ kind: 'shaft', id: lift.id }, building)!, label: 'Touche l’ascenseur' }
    const { basements } = building.size
    const isUp = floor > lift.top - basements
    const floors = isUp ? { bottomFloor: lift.top - basements + 1, topFloor: floor } : { bottomFloor: floor, topFloor: lift.bottom - basements - 1 }
    return { x: lift.x, width: SHAFTS[lift.kind].width, ...floors, label: `Tire le ${isUp ? 'haut' : 'bas'} jusqu’${atFloor(floor)}` }
  }

  function markOfRubble(building: BuildingView): GuideMark | undefined {
    const heap = heapToClear.value
    const area = heap && areaOf({ kind: 'heap', id: heap.id }, building)
    return area && { ...area, label: MARK_LABELS.clear, isRubble: true }
  }

  return computed((): GuideMark | undefined => {
    // The stamp first, then the next place.
    if (celebration.value?.step) return undefined
    const building = game.building.value
    const state = guide.value
    if (!building || !state) return undefined
    if (note.value) return state.target && areaOf(state.target, building)
    const { tool, selected } = game.ui
    if (floorToReach.value !== undefined) return tool ? undefined : areaToPull(building, floorToReach.value)
    const verb = view.input.value === 'touch' ? 'Touche ici' : 'Clique ici'
    switch (step.value) {
      case 'lift': {
        const spot = spotFor('lift', building)
        return spot && { ...spot, label: 'Jusqu’à l’étage 3 au moins' }
      }
      case 'tenants':
      case 'cafe':
      case 'janitor':
      case 'hotel': {
        if (heapToClear.value) return !tool || tool.kind === 'demolish' || isToolAsked.value ? markOfRubble(building) : undefined
        const spot = tool && !isToolAsked.value ? undefined : spotFor(step.value, building)
        return spot && { ...spot, label: MARK_LABELS.here }
      }
      case 'sheet':
      case 'car':
      case 'price': {
        const isOpen = state.target && selected?.kind === state.target.kind && selected.id === state.target.id
        const area = state.target && !isOpen && !tool ? areaOf(state.target, building) : undefined
        return area && { ...area, label: verb }
      }
      // It lasts for days: the place only shows once the advised room is in hand.
      case 'star':
        if (heapToClear.value) return tool?.kind === 'demolish' ? markOfRubble(building) : undefined
        return tool?.kind === 'room' && isToolAsked.value ? spotForNew(tool.room, building) : undefined
      default:
        return undefined
    }
  })
}

/** Tells the simulation what the player has looked at, once it is closed or has been read. To use once. */
export function useGuideReports(): void {
  const { game } = useUi()
  const seen = ref<Sight>()
  let timer = 0
  const looked = computed((): Sight | undefined => {
    const status = game.status.value
    if (!status?.guide || status.guide.isStopped) return undefined
    const { selected, panel, overlay } = game.ui
    if (panel === 'reviews' && status.reviews.length > 0) return 'reviews'
    if (panel === 'requests' && (status.requests.length > 0 || status.guide.step === 'requests')) return 'requests'
    if (overlay === 'noise') return 'noise'
    return selected?.kind === 'room' && status.detail?.kind === 'room' && status.detail.type !== 'hall' ? 'sheet' : undefined
  })
  function report(): void {
    clearTimeout(timer)
    const sight = seen.value
    seen.value = undefined
    if (sight && SIGHTS.includes(sight) && !game.status.value?.guide?.seen.includes(sight)) void game.command({ type: 'seeSight', sight })
  }
  watch(looked, (sight) => {
    report()
    seen.value = sight
    if (sight) timer = window.setTimeout(report, READING_MS)
  })
  /** The view of the noise darkens the tower: once it has been read, the normal one comes back. */
  watch(celebration, (_, shown) => {
    if (shown?.step !== 'noise' || game.ui.overlay !== 'noise') return
    game.setOverlay('none')
    if (game.ui.panel === 'views') game.openPanel(undefined)
  })
  onBeforeUnmount(() => clearTimeout(timer))
}
