import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { ScreenRect } from '../render/viewApi.ts'
import { useUi } from './context.ts'

/** Where the ghost is on screen, and on which floors. */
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
  let stop = () => {}
  onMounted(() => {
    update()
    stop = view.onMove(update)
  })
  onBeforeUnmount(() => stop())
  return { rect, floors }
}
