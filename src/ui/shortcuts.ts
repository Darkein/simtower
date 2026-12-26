import { onBeforeUnmount, onMounted } from 'vue'
import { settings } from '../storage/settings.ts'
import { useUi } from './context.ts'
import { useProblems } from './problems.ts'
import { useWholeTower } from './wholeTower.ts'

/** The keys that act on the panels. Tools, the selection and the view are handled with the pointer, unless a key is taken here. */
export function useShortcuts(): void {
  const { game } = useUi()
  const { next, show } = useProblems()
  const { closeRequests } = useWholeTower()

  /** Escape closes a dialog even from one of its fields, or the panel beside the tower. */
  function closePanel(event: KeyboardEvent): void {
    const { dialog, tool, selected, panel } = game.ui
    if (dialog) {
      event.preventDefault()
      game.ui.dialog = undefined
      return
    }
    if (tool || selected) return
    if (!panel) {
      if (game.ui.overlay !== 'none') game.setOverlay('none')
      return
    }
    if (panel === 'requests') {
      closeRequests()
      return
    }
    if (panel === 'views') game.setOverlay('none')
    game.openPanel(undefined)
  }
  function pressLetter(event: KeyboardEvent, act: () => void): void {
    const isTyping = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement
    if (isTyping || game.ui.dialog || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    act()
  }
  function pressKey(event: KeyboardEvent): void {
    if (event.code === 'Escape') closePanel(event)
    else if (event.code === 'KeyN') pressLetter(event, () => next.value && show(next.value))
    else if (event.code === 'KeyP') pressLetter(event, () => (settings.isPlanOpen = !settings.isPlanOpen))
  }
  onMounted(() => window.addEventListener('keydown', pressKey, { capture: true }))
  onBeforeUnmount(() => window.removeEventListener('keydown', pressKey, { capture: true }))
}
