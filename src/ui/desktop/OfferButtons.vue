<script setup lang="ts">
import { useUi } from '../context.ts'
import { useOffers } from '../offers.ts'
import StarIcon from '../parts/StarIcon.vue'

defineProps<{ isCompact: boolean }>()
const { game } = useUi()
const { canChoosePolicy, canTakeLoan, loanText, openPolicies, takeLoan } = useOffers()
</script>

<template>
  <div class="offers">
    <button v-if="canChoosePolicy" class="button outlined policy" data-test="open-policy" :aria-pressed="game.ui.dialog === 'policy'" @click="openPolicies"><StarIcon v-if="!isCompact" />Choisir une politique</button>
    <button v-if="canTakeLoan" class="button outlined" data-test="take-loan" :title="loanText" :aria-label="loanText" @click="takeLoan">{{ isCompact ? 'Prêt de relance' : loanText }}</button>
  </div>
</template>

<style scoped>
.offers { display: grid; gap: 6px; }
.button { padding: 0 8px; gap: 7px; font-size: var(--t-note); line-height: 1.15; white-space: normal; }
.star { width: 18px; height: 18px; color: var(--lamp); }
[aria-pressed='true'] { color: var(--lamp); }
.compact .offers { grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); }
.compact .button { font-size: 14px; padding: 0 4px; gap: 4px; text-align: center; }
</style>
