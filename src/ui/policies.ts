import { computed, ref } from 'vue'
import { POLICIES, POLICY_ATTENDANCE_PERCENT, VOCATION_PUBLICS, type PolicyId } from '../data/policies.ts'
import { POLICY_TEXTS, PUBLIC_NAMES, ROOM_TEXTS, VOCATION_NAMES } from '../data/texts.ts'
import { useStatus, useUi } from './context.ts'

/** A policy is final: the player picks a card, reads it, then confirms. */
export function usePolicyChoice() {
  const { game } = useUi()
  const status = useStatus()
  const picked = ref<PolicyId>()
  const taken = computed(() => status.value.policies.map((policy) => ({ name: POLICY_TEXTS[policy].name, vocation: POLICIES[policy].vocation })))
  return {
    picked,
    pickedName: computed(() => picked.value && POLICY_TEXTS[picked.value].name),
    taken,
    options: computed(() => status.value.availablePolicies.map((id) => {
      const { vocation, unlocks } = POLICIES[id]
      const already = taken.value.filter((policy) => policy.vocation === vocation).map(({ name }) => name)
      return {
        id, room: unlocks, ...POLICY_TEXTS[id],
        vocation: VOCATION_NAMES[vocation],
        unlocks: ROOM_TEXTS[unlocks].name.toLowerCase(),
        effect: `Fréquentation +${POLICY_ATTENDANCE_PERCENT} % : ${VOCATION_PUBLICS[vocation].map((audience) => PUBLIC_NAMES[audience].toLowerCase()).join(', ')}.`,
        already: already.length === 0 ? 'Aucune politique prise' : `${already.length > 1 ? 'Déjà prises' : 'Déjà prise'} : ${already.join(', ')}`,
      }
    })),
    close: () => (game.ui.dialog = undefined),
    async confirm() {
      if (picked.value && !(await game.command({ type: 'choosePolicy', policy: picked.value }))) game.ui.dialog = undefined
    },
  }
}
