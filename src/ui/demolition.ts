import { computed, ref, watch } from 'vue'
import type { Target } from '../sim/commands.ts'
import { useUi } from './context.ts'
import { holdingText } from './ground.ts'
import { cutOffWarning } from './reach.ts'

/** Asks twice before demolishing what is selected. */
export function useDemolition(target: () => Target) {
  const { game } = useUi()
  const isConfirming = ref(false)
  watch(() => `${target().kind}-${target().id}`, () => (isConfirming.value = false))
  const refusal = computed(() => holdingText(target(), game.building.value!, game.status.value?.ground))
  return {
    isConfirming,
    /** Before the second press, when rooms can be reached only that way. */
    warning: computed(() => (isConfirming.value ? cutOffWarning(game.building.value!, target()) : undefined)),
    /** A foundation that the tower cannot do without. */
    refusal,
    async demolish() {
      if (refusal.value) return
      if (!isConfirming.value) {
        isConfirming.value = true
        return
      }
      isConfirming.value = false
      if (!(await game.command({ type: 'demolish', target: { ...target() } }))) game.select(undefined)
    },
  }
}
