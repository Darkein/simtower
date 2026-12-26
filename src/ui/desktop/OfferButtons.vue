<script setup lang="ts">
import { useOffers } from '../offers.ts'
import StarIcon from '../parts/StarIcon.vue'

const { canChoosePolicy, canTakeLoan, loanText, openPolicies, takeLoan } = useOffers()
</script>

<template>
  <div class="offers" data-test="offers">
    <button v-if="canChoosePolicy" class="button strong" data-test="open-policy" @click="openPolicies"><StarIcon />Choisir une politique</button>
    <button v-if="canTakeLoan" class="button strong" data-test="take-loan" @click="takeLoan">{{ loanText }}</button>
  </div>
</template>

<style scoped>
.offers { display: grid; justify-items: start; gap: var(--s-s); }
.button { box-shadow: inset 0 0 0 1.5px var(--gold), 0 0 0 1px var(--outline), var(--shadow-raised); }
.star { width: 18px; height: 18px; color: var(--lamp); }
</style>
