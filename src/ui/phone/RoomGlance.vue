<script setup lang="ts">
import { computed } from 'vue'
import type { RoomDetail } from '../../worker/protocol.ts'
import ContractorOffer from '../content/ContractorOffer.vue'
import CoolingChoice from '../content/CoolingChoice.vue'
import CrewBlock from '../content/CrewBlock.vue'
import PriceChoice from '../content/PriceChoice.vue'
import RoomKeys from '../content/RoomKeys.vue'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { useRoom } from '../rooms.ts'
import { useStaff } from '../staff.ts'

/** The folded sheet: figures, one piece of news, one thing to do. All of it is in sight, the rest is one pull away. */
const { detail } = defineProps<{ detail: RoomDetail }>()
const { spec, about, headline, incident, urgentCall, keyFigures } = useRoom(() => detail)
const { openTrade } = useStaff()
/** What a room without income is for: when it is new, or has nothing else to say. */
const hasPurpose = computed(() => spec.value.income === 0 && !incident.value && (keyFigures.value.length === 0 ? !headline.value : detail.crew?.isAwaited))
const conflict = computed(() => incident.value?.conflict)
</script>

<template>
  <div class="glance" data-test="glance">
    <RoomKeys :detail="detail" />
    <p v-if="headline" class="news" data-test="headline">
      <ProblemSign v-if="headline.sign" :kind="headline.sign" :size="22" /><AppIcon v-else-if="headline.icon" :name="headline.icon" :size="22" />
      <b v-if="headline.points" :class="headline.isLoss ? 'loss' : 'plus'">{{ headline.points }}</b><FineText :text="headline.text" />
    </p>
    <p v-if="hasPurpose" class="second about"><FineText :text="about" /></p>
    <button v-if="conflict" class="button outlined" data-test="conflict-staff" @click="openTrade(conflict.trade)"><AppIcon name="staff" />Voir le personnel</button>
    <ContractorOffer v-else-if="urgentCall" :contractor="urgentCall.view" :target="urgentCall.target" :is-pressing="incident?.isPressing" is-short />
    <PriceChoice v-else-if="spec.income > 0" :detail="detail" is-short />
    <CoolingChoice v-else-if="detail.type === 'cooling'" />
    <CrewBlock v-else-if="detail.crew?.limits" :detail="detail" is-short />
  </div>
</template>

<style scoped>
.glance { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-s); }
.news { display: flex; align-items: center; gap: var(--s-s); min-height: 22px; font-size: var(--t-legend); font-weight: 600; line-height: var(--lh-label); }
.about { line-height: var(--lh-label); }
.glance :deep(.contractor .button) { min-height: var(--target); }
/* The price of the button is in grey: the reasons wait in the unfolded sheet. */
.glance :deep(:is(.rules, .lacking)) { display: none; }
</style>
