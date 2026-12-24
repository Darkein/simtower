import { onBeforeUnmount, onMounted, type ShallowRef } from 'vue'

const FOCUSABLE = 'button:not(:disabled), select, input, [tabindex="0"]'

/** The keyboard goes into the dialog, stays there, and comes back where it was. After a click it does not: the space bar must pause the game, not press the same button again. */
export function useDialogFocus(dialog: Readonly<ShallowRef<HTMLElement | null>>): void {
  const before = document.querySelector<HTMLElement>(':focus-visible')

  function keepInside(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || !dialog.value) return
    const targets = [...dialog.value.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((target) => target.offsetParent !== null)
    const [first, last] = [targets[0], targets.at(-1)]
    const current = document.activeElement
    const isLeaving = event.shiftKey ? current === first || current === dialog.value : current === last
    if (!isLeaving) return
    event.preventDefault()
    ;(event.shiftKey ? last : first)?.focus()
  }
  onMounted(() => {
    dialog.value?.focus({ preventScroll: true })
    dialog.value?.addEventListener('keydown', keepInside)
  })
  onBeforeUnmount(() => before?.isConnected && before.focus({ preventScroll: true }))
}
