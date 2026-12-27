<script setup lang="ts">
import { WEAR } from '../../data/staff.ts'
import { formatMoney, wearText } from '../../data/texts.ts'
import type { ShaftDetail } from '../../worker/protocol.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import { useShaft } from '../shafts.ts'

const { detail } = defineProps<{ detail: ShaftDetail }>()
const { spec, addPrice, removeRefund, setCars } = useShaft(() => detail)
</script>

<template>
  <div class="cars">
    <div class="stepper">
      <button class="button outlined" :aria-label="`Retirer une cabine, ${formatMoney(removeRefund)} rendus`" data-test="remove-car" :disabled="detail.cars - 1 <= detail.brokenCars" @click="setCars(detail.cars - 1)"><AppIcon name="minus" /></button>
      <DigitText :text="detail.cars" class="count" data-test="cars" />
      <button class="button outlined" :aria-label="`Ajouter une cabine, ${formatMoney(addPrice)}`" data-test="add-car" :disabled="detail.cars >= spec.maxCars" @click="setCars(detail.cars + 1)"><AppIcon name="plus" /></button>
    </div>
    <p>{{ detail.cars > 1 ? 'cabines' : 'cabine' }}, {{ spec.maxCars }} au plus</p>
    <p class="second prices"><span>Ajouter : {{ formatMoney(addPrice) }}</span><span>Retirer : +{{ formatMoney(removeRefund) }}</span></p>
    <p class="wear" data-test="shaft-wear"><span class="second">Usure</span><span :class="{ loss: detail.wear > WEAR.breakFrom }">{{ wearText(detail.wear) }}</span></p>
  </div>
</template>

<style scoped>
.cars { display: grid; grid-template-columns: auto 1fr; gap: var(--s-m); align-items: center; }
.stepper { display: grid; grid-template-columns: auto 44px auto; align-items: center; justify-items: center; }
.count { --t: var(--n-l); }
.button { padding: 0; }
.desktop .cars { column-gap: var(--s-s); }
.desktop .stepper { grid-template-columns: auto 40px auto; }
.phone .count { --t: var(--n-xl); }
.phone .button { width: 48px; height: 48px; }
p { line-height: var(--lh-label); font-weight: 600; font-size: var(--t-legend); }
.prices { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 var(--s-m); font-weight: 500; }
.wear { grid-column: 1 / -1; display: flex; justify-content: space-between; gap: var(--s-m); }
.desktop .cars > p:not(.prices, .wear) { font-stretch: var(--w-narrow); white-space: nowrap; }
.phone .stepper { grid-row: 1 / 3; }
.phone .cars { gap: 0 var(--s-m); }
.phone .cars > p:not(.prices, .wear) { align-self: end; }
.phone .prices { grid-column: 2; display: grid; }
</style>
