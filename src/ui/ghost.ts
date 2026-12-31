import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { COOLING_CELLS } from '../data/places.ts'
import { CAUSE_NAMES, COOLING_LATER, COOLNESS_LABEL, OUT_OF_REACH, STAFF_ONLY_REACH, USELESS_COOLING, basementLeftText, besideFinds, cellsLeftText, coolnessText, entryText, linkText, partlyUsedText, shareChangeText, touchText } from '../data/texts.ts'
import type { ScreenRect } from '../render/viewApi.ts'
import { isStaffRoom } from '../sim/building.ts'
import { isSameOutline } from '../sim/outlines.ts'
import { RoomFlag } from '../worker/protocol.ts'
import { hasEntranceFloor } from './building.ts'
import { useUi } from './context.ts'
import { isFlightUseful, legsFromGround } from './reach.ts'

/** Where the ghost is on screen, on which floors, and why nobody would come. */
export function useGhostPlace() {
  const { game, view } = useUi()
  const rect = ref<ScreenRect>()
  const floors = ref({ bottom: 0, top: 0 })
  const cell = ref(0)
  function update(): void {
    rect.value = view.ghostRect()
    if (!rect.value) return
    const [ground, above] = [view.screenOf(0, 0).y, view.screenOf(0, 1).y]
    const height = ground - above
    const basements = game.building.value?.size.basements ?? 0
    const { x, y, height: ghostHeight } = rect.value
    const left = view.screenOf(0, 0).x
    cell.value = Math.round((x - left) / (view.screenOf(1, 0).x - left))
    const bottomLevel = Math.round((ground - (y + ghostHeight - height / 2)) / height)
    floors.value = { bottom: bottomLevel - basements, top: bottomLevel - basements + Math.round(ghostHeight / height) - 1 }
  }
  /** A service elevator alone brings nobody, neither to a new room nor to those that wait for an elevator. */
  const reachWarning = computed(() => {
    const { tool, hint } = game.ui
    const building = game.building.value
    if (!tool || !building || hint?.isError || view.placement.value?.error) return undefined
    const { rooms, shafts, size } = building
    const [bottom, top] = [floors.value.bottom + size.basements, floors.value.top + size.basements]
    const isHere = (x: number) => isSameOutline(building, x, cell.value)
    if (tool.kind === 'shaft' && tool.shaft === 'service') {
      const isStranded = ({ id, type, x, level }: (typeof rooms)[number]) => level >= bottom && level <= top && isHere(x) && !isStaffRoom(type) && (game.status.value!.roomLooks[id] & RoomFlag.Unreachable) > 0
      return shafts.every(({ kind }) => kind === 'service') || rooms.some(isStranded) ? STAFF_ONLY_REACH.shaft : undefined
    }
    if (tool.kind === 'stairs') return [false, true].some((isForStaff) => isFlightUseful(building, legsFromGround(building, isForStaff), cell.value, bottom)) ? undefined : OUT_OF_REACH
    if (!(view.placement.value ?? hint)?.isOutOfReach) return undefined
    if (shafts.some(({ kind, x, served }) => kind === 'service' && isHere(x) && served[bottom])) return STAFF_ONLY_REACH.room
    return tool.kind === 'room' && hasEntranceFloor(tool.room) ? entryText(floors.value.bottom) : OUT_OF_REACH
  })
  /** What the room would share with its neighbours, once it can be built. */
  const linkNote = computed(() => {
    const { tool, hint, link } = game.ui
    return tool?.kind === 'room' && link && !hint?.isError && !view.placement.value?.error ? linkText(tool.room, link) : undefined
  })
  /** The cold that would be mostly wasted: said in red, before the money is spent. */
  const uselessNote = computed(() => {
    const { quoted } = game.ui
    const cooling = game.status.value?.cooling
    if (!quoted?.coolnessChange || !cooling || quoted.cutOffRooms > 0) return undefined
    const needed = Object.values(cooling.cells).reduce((sum, cells) => sum + cells, 0)
    if (needed === 0) return USELESS_COOLING.nothing
    if (cooling.supply >= needed) return USELESS_COOLING.full
    return needed - cooling.supply < COOLING_CELLS / 2 ? partlyUsedText(needed - cooling.supply) : undefined
  })
  /** What touches the room: rubble first. */
  const touched = computed((): { text: string; isLoss: boolean }[] => {
    const { heaps = 0, finds = [], rubbleMood = 0, findMood = 0, moreSales } = game.ui.quoted?.touched ?? {}
    const lines = []
    if (heaps > 0) lines.push({ text: touchText(CAUSE_NAMES.rubble, rubbleMood), isLoss: true })
    if (finds.length > 0) lines.push({ text: touchText(besideFinds(finds), findMood, moreSales), isLoss: false })
    return lines
  })
  /** The coolness that the room would have, or would give, then the place left. */
  const outlook = computed((): string[] => {
    const { quoted } = game.ui
    const cooling = game.status.value?.cooling
    if (!quoted) return []
    const { coolness, coolnessChange, fromSunrise, basementCellsLeft, cellsLeft, cutOffRooms } = quoted
    const lines: string[] = []
    if (coolness !== undefined) lines.push(coolnessText(coolness, fromSunrise?.coolness))
    if (coolnessChange && cooling && cutOffRooms === 0 && (!uselessNote.value || Object.values(coolnessChange.before).some((before) => before < 100))) {
      const { cells, first, next } = cooling
      const isEmpty = Object.values(cells).every((count) => count === 0)
      if (!isEmpty) lines.push(`${COOLNESS_LABEL} : ${shareChangeText(coolnessChange.before, coolnessChange.after, cells, first)}`)
      const later = fromSunrise?.coolnessChange
      if (!isEmpty && later && next) lines.push(`${COOLING_LATER} : ${shareChangeText(later.before, later.after, cells, next.first)}`)
    }
    if (basementCellsLeft !== undefined) lines.push(basementLeftText(basementCellsLeft))
    if (cellsLeft !== undefined) lines.push(cellsLeftText(cellsLeft))
    return lines
  })
  let stop = () => {}
  onMounted(() => {
    update()
    stop = view.onMove(update)
  })
  onBeforeUnmount(() => stop())
  return { rect, floors, reachWarning, linkNote, uselessNote, touched, outlook }
}
