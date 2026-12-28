import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { OUT_OF_REACH, STAFF_ONLY_REACH, entryText, linkText } from '../data/texts.ts'
import type { ScreenRect } from '../render/viewApi.ts'
import { isStaffRoom } from '../sim/building.ts'
import { RoomFlag } from '../worker/protocol.ts'
import { hasEntranceFloor } from './building.ts'
import { useUi } from './context.ts'
import { isFlightUseful, legsFromGround } from './reach.ts'

/** Where the ghost is on screen, on which floors, and why nobody would come. */
export function useGhostPlace() {
  const { game, view } = useUi()
  const rect = ref<ScreenRect>()
  const floors = ref({ bottom: 0, top: 0 })
  function update(): void {
    rect.value = view.ghostRect()
    if (!rect.value) return
    const [ground, above] = [view.screenOf(0, 0).y, view.screenOf(0, 1).y]
    const height = ground - above
    const basements = game.building.value?.size.basements ?? 0
    const { y, height: ghostHeight } = rect.value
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
    if (tool.kind === 'shaft' && tool.shaft === 'service') {
      const isStranded = ({ id, type, level }: (typeof rooms)[number]) => level >= bottom && level <= top && !isStaffRoom(type) && (game.status.value!.roomLooks[id] & RoomFlag.Unreachable) > 0
      return shafts.every(({ kind }) => kind === 'service') || rooms.some(isStranded) ? STAFF_ONLY_REACH.shaft : undefined
    }
    if (tool.kind === 'stairs') return [false, true].some((isForStaff) => isFlightUseful(legsFromGround(building, isForStaff), bottom)) ? undefined : OUT_OF_REACH
    if (!(view.placement.value ?? hint)?.isOutOfReach) return undefined
    if (shafts.some(({ kind, served }) => kind === 'service' && served[bottom])) return STAFF_ONLY_REACH.room
    return tool.kind === 'room' && hasEntranceFloor(tool.room) ? entryText(floors.value.bottom) : OUT_OF_REACH
  })
  /** What the room would share with its neighbours, once it can be built. */
  const linkNote = computed(() => {
    const { tool, hint, link } = game.ui
    return tool?.kind === 'room' && link && !hint?.isError && !view.placement.value?.error ? linkText(tool.room, link) : undefined
  })
  let stop = () => {}
  onMounted(() => {
    update()
    stop = view.onMove(update)
  })
  onBeforeUnmount(() => stop())
  return { rect, floors, reachWarning, linkNote }
}
