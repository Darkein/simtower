<script setup lang="ts">
import { computed } from 'vue'
import { CONTRACTOR_TEXTS, formatMoney } from '../../data/texts.ts'
import type { Target } from '../../sim/commands.ts'
import type { ContractorView } from '../../worker/protocol.ts'
import { useStatus, useUi } from '../context.ts'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { whenText } from '../staff.ts'

/** Somebody from outside: dear, slow, and only for what is broken. `isPressing` when nobody else takes care of it. */
const { contractor, target, isShort } = defineProps<{ contractor: ContractorView; target: Target; isPressing?: boolean; isShort?: boolean }>()
const { game } = useUi()
const status = useStatus()
const isTooExpensive = computed(() => contractor.price > status.value.money)
const rules = computed(() => [contractor.recentCalls > 0 && CONTRACTOR_TEXTS.dearer(contractor.recentCalls), !isShort && CONTRACTOR_TEXTS.wear].filter(Boolean).join(' '))
</script>

<template>
  <div class="contractor">
    <p v-if="contractor.arrivesAt !== undefined" class="expected" data-test="contractor-expected">{{ CONTRACTOR_TEXTS.expected(whenText(contractor.arrivesAt, status.tick)) }}</p>
    <template v-else>
      <button class="button wide" :class="isPressing ? 'urgent' : 'outlined'" :disabled="isTooExpensive" data-test="contractor" @click="game.command({ type: 'callContractor', target })">{{ CONTRACTOR_TEXTS.call }}<DigitText :text="formatMoney(contractor.price)" size="m" /></button>
      <p v-if="isTooExpensive" class="lacking loss">Pas assez d’argent.</p>
      <p v-if="rules" class="second rules"><FineText :text="rules" /></p>
    </template>
  </div>
</template>

<style scoped>
.contractor { display: grid; gap: var(--s-xs); }
.button { white-space: normal; line-height: var(--lh-label); }
p { line-height: var(--lh-label); }
.expected, .lacking { font-weight: 600; }
.rules { font-size: var(--t-legend); font-weight: 500; }
</style>
