import { ref } from 'vue'
import { settings } from '../storage/settings.ts'
import { useUi } from './context.ts'

/** Where the player was before the whole tower. */
let before: { x: number; level: number } | undefined
/** Set when opening the requests has moved the view away: closing them brings it back. */
const isShownForRequests = ref(false)

/** Moves of the view that go with a panel. */
export function useWholeTower() {
  const { game, view, lookAt, centerCell } = useUi()

  function show(): void {
    before = centerCell()
    view.fitTower()
  }
  function leave(): void {
    const { x, level } = before ?? centerCell()
    lookAt(() => view.leaveWholeTower(), () => view.centerOn(x, level))
  }

  function closeRequests(): void {
    game.openPanel(undefined)
    settings.isRequestBoardOpen = false
    if (isShownForRequests.value && view.isWholeTower.value) leave()
    isShownForRequests.value = false
  }
  return {
    toggle: () => (view.isWholeTower.value ? leave() : show()),
    closeRequests,
    toggleRequests() {
      if (game.ui.panel === 'requests') {
        closeRequests()
        return
      }
      game.openPanel('requests')
      settings.isRequestBoardOpen = true
      if (view.isWholeTower.value) return
      isShownForRequests.value = true
      show()
    },
    /** From a request to its place: the board stays open beside the tower. */
    showPlace(x: number, level: number) {
      isShownForRequests.value = false
      lookAt(() => view.centerOn(x, level))
    },
  }
}
