<script setup lang="ts">
import { GIVE_FIND } from '../../data/texts.ts'
import type { FindDetail } from '../../worker/protocol.ts'
import { useFind } from '../finds.ts'

/** What a find brings, and what the town gives for it. The same for as long as it is there. */
const { detail } = defineProps<{ detail: FindDetail }>()
const { about, neighbours, sales, keepText, giveText, keep, give } = useFind(() => detail)
</script>

<template>
  <div class="find">
    <p>{{ about }}</p>
    <p><b>{{ neighbours }}<template v-if="sales">{{ ' ' }}{{ sales }}</template></b></p>
    <p class="second">{{ GIVE_FIND.about }}</p>
    <div class="answers">
      <button class="button strong" data-test="find-keep" @click="keep">{{ keepText }}</button>
      <button class="button outlined" data-test="find-give" @click="give">{{ giveText }}</button>
    </div>
  </div>
</template>

<style scoped>
.find { display: grid; gap: var(--s-s); padding-top: var(--s-s); line-height: var(--lh-text); }
.answers { display: grid; grid-template-columns: 1fr 1.5fr; gap: var(--s-s); margin-top: var(--s-xs); }
.answers .button { min-width: 0; padding: 0 var(--s-s); }
.phone .find { padding-top: 0; font-size: var(--t-legend); line-height: var(--lh-label); }
</style>
