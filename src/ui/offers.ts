import { computed } from 'vue'
import { LOAN_TARGET } from '../data/balance.ts'
import { formatMoney } from '../data/texts.ts'
import { useStatus, useUi } from './context.ts'

/** What waits for a decision and must be seen at rest. */
export function useOffers() {
  const { game } = useUi()
  const status = useStatus()
  return {
    canChoosePolicy: computed(() => status.value.availablePolicies.length > 0),
    canTakeLoan: computed(() => status.value.canTakeLoan),
    loanText: `Prêt de relance : revenir à ${formatMoney(LOAN_TARGET)}`,
    openPolicies: () => (game.ui.dialog = 'policy'),
    takeLoan: () => game.command({ type: 'takeLoan' }),
  }
}
