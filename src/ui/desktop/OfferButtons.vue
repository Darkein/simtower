<script setup lang="ts">
import { computed } from 'vue'
import { useUi } from '../context.ts'
import { useOffers } from '../offers.ts'
import StarIcon from '../parts/StarIcon.vue'

const { isCompact } = defineProps<{ isCompact: boolean }>()
const { game } = useUi()
const { canChoosePolicy, canTakeLoan, loanText, openPolicies, takeLoan } = useOffers()
/** Side by side in few words when there is little room, or two offers. */
const isShort = computed(() => isCompact || (canChoosePolicy.value && canTakeLoan.value))
</script>

<template>
  <div class="offers" :class="{ short: isShort }">
    <button v-if="canChoosePolicy" class="button outlined policy" data-test="open-policy" :aria-pressed="game.ui.dialog === 'policy'" @click="openPolicies"><StarIcon v-if="!isShort" />Choisir une politique</button>
    <button v-if="canTakeLoan" class="button outlined" data-test="take-loan" :title="loanText" :aria-label="loanText" @click="takeLoan">{{ isShort ? 'Prêt de relance' : loanText }}</button>
  </div>
</template>

<style scoped>
.offers { flex: none; display: grid; gap: 6px; }
.compact .offers { margin-bottom: clamp(0px, (100vh - 760px) / 4, 24px); }
.button { padding: 0 8px; gap: 7px; font-size: var(--t-note); line-height: 1.15; white-space: normal; }
.star { width: 18px; height: 18px; color: var(--lamp); }
[aria-pressed='true'] { color: var(--lamp); }
.short { grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); }
.short .button { font-size: 14px; padding: 0 4px; gap: 4px; text-align: center; }
</style>
