import { ref, watch } from 'vue'
import type { Target } from '../sim/commands.ts'
import { useUi } from './context.ts'

/** Asks twice before demolishing what is selected. */
export function useDemolition(target: () => Target) {
  const { game } = useUi()
  const isConfirming = ref(false)
  watch(() => `${target().kind}-${target().id}`, () => (isConfirming.value = false))
  return {
    isConfirming,
    async demolish() {
      if (!isConfirming.value) {
        isConfirming.value = true
        return
      }
      isConfirming.value = false
      if (!(await game.command({ type: 'demolish', target: { ...target() } }))) game.select(undefined)
    },
  }
}
