import { ref, watch } from 'vue'
import { settings } from '../storage/settings.ts'
import { useUi } from './context.ts'

/** Where the player was before asking for the whole tower. Forgotten when it is left, whatever the way. */
let before: { x: number; level: number } | undefined
/** Set when opening the requests has moved the view away: closing them brings it back. */
const isShownForRequests = ref(false)

/** Moves of the view that go with a panel. */
export function useWholeTower() {
  const { game, view, lookAt, centerCell } = useUi()

  function show(): void {
    before = centerCell()
    lookAt(() => view.fitTower())
    const stop = watch(view.isWholeTower, (isWhole) => {
      if (isWhole) return
      before = undefined
      stop()
    })
  }
  function leave(): void {
    const hasPlace = before !== undefined
    const { x, level } = before ?? centerCell()
    const goBack = () => view.centerOn(x, level)
    lookAt(hasPlace ? () => view.leaveWholeTower() : goBack, goBack)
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
      isShownForRequests.value = !view.isWholeTower.value
      if (isShownForRequests.value) show()
    },
    /** From its notice to a request: the view stays where it is. */
    openRequest(id: number) {
      game.openRequest(id)
      settings.isRequestBoardOpen = true
    },
    /** From a request to its place: the board stays open beside the tower. */
    showPlace(x: number, level: number) {
      isShownForRequests.value = false
      lookAt(() => view.centerOn(x, level))
    },
  }
}
