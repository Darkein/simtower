<script setup lang="ts">
import { computed } from 'vue'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import StarIcon from '../parts/StarIcon.vue'

/** What waits for a decision, on one line just above the bar. */
const { canChoosePolicy, canTakeLoan, loanText, openPolicies, takeLoan } = useOffers()
const areBoth = computed(() => canChoosePolicy.value && canTakeLoan.value)
</script>

<template>
  <div v-if="canChoosePolicy || canTakeLoan" class="leather strip" role="group" aria-label="À décider">
    <button v-if="canTakeLoan" data-test="take-loan" :aria-label="loanText" @click="takeLoan">{{ areBoth ? 'Prêt de relance' : loanText }}</button>
    <button v-if="canChoosePolicy" data-test="open-policy" aria-label="Choisir une politique" @click="openPolicies"><StarIcon />{{ areBoth ? 'Politique' : 'Choisir une politique' }}<AppIcon v-if="!areBoth" name="right" :size="18" /></button>
  </div>
</template>

<style scoped>
.strip { position: absolute; left: 0; bottom: var(--foot); z-index: 2; max-width: calc(100% - 48px); height: 44px; display: flex; border-radius: 0 var(--radius-l) 0 0; box-shadow: inset 0 1px #d9b26f99, 0 -1px #14060d, inset -1px 0 #d9b26f66; }
button { flex: 1 1 auto; display: flex; align-items: center; justify-content: center; gap: var(--s-s); padding: 0 var(--s-s); font-weight: 600; font-size: var(--t-text); white-space: nowrap; font-stretch: var(--w-snug); border-radius: var(--radius); }
button + button { box-shadow: inset 1px 0 #d9b26f66; }
.icon { width: 18px; height: 18px; color: var(--lamp); }
.landscape .strip { left: var(--ruler); bottom: 0; border-radius: var(--radius-l) var(--radius-l) 0 0; }
</style>
