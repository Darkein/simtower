<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { OUTCOME_WORDS } from '../../data/guideTexts.ts'
import { REQUEST_TEXTS } from '../../data/requestTexts.ts'
import { useStatus } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import { rewardOf, senderOf } from '../requests.ts'
import { reveal } from '../reveal.ts'
import StampMark from './StampMark.vue'

/** The last requests that are over, the ones that wait for their pay first. One line until the player asks for them. */
const status = useStatus()
const lines = computed(() => [
  ...status.value.answeredRequests.map((request) => ({ request, isDone: true, text: OUTCOME_WORDS.answered })),
  ...status.value.closedRequests.map((request) => ({ request, isDone: request.isDone, text: request.isDone ? rewardOf(request) : OUTCOME_WORDS.expiredGain })),
])
const isUnfolded = ref(false)
const section = useTemplateRef('section')
function toggle(): void {
  isUnfolded.value = !isUnfolded.value
  if (isUnfolded.value) void nextTick(() => reveal(section.value))
}
</script>

<template>
  <section v-if="lines.length > 0" ref="section" class="paper past" data-test="past-requests">
    <button class="toggle" :aria-expanded="isUnfolded" data-test="toggle-past" @click="toggle"><span>{{ OUTCOME_WORDS.recent }} ({{ lines.length }})</span><AppIcon name="down" :size="18" class="unfold" /></button>
    <ul v-if="isUnfolded">
      <li v-for="{ request, isDone, text } in lines" :key="request.id" :class="{ late: !isDone }">
        <div><b>{{ REQUEST_TEXTS[request.template].title }}</b><span class="second">{{ senderOf(request) }}</span><FineText v-if="text" class="outcome" :text="text" /></div>
        <StampMark :word="isDone ? OUTCOME_WORDS.done : OUTCOME_WORDS.expired" :is-late="!isDone" is-small />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.toggle { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: var(--target); padding: 0 var(--s-s) 0 var(--pad-card); font-weight: 600; text-align: left; }
[aria-expanded='true'] .unfold { rotate: 180deg; }
ul { padding: 0 var(--pad-card) var(--s-s); }
li { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: var(--s-m); padding: var(--s-s) var(--s-xs) var(--s-s) 0; line-height: var(--lh-label); }
li + li { border-top: 1px solid var(--paper-line); }
.second, .outcome { display: block; font-size: var(--t-legend); }
.outcome { font-weight: 600; color: var(--plus); }
.late .outcome { color: var(--second); font-weight: 500; }
</style>
