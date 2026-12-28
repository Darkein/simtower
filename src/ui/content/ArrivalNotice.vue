<script setup lang="ts">
import { computed, watch } from 'vue'
import { plural } from '../../data/texts.ts'
import { useUi } from '../context.ts'
import { celebration, starMoment } from '../guide/celebrations.ts'
import { isSheetLarge } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { useRequests } from '../requests.ts'

/** Who asks, and for what. Several requests share it: the most pressing one speaks. */
const emit = defineEmits<{ show: [request: number] }>()
const { game, view } = useUi()
const { cards } = useRequests()
const SHOWN_MS = 8000
const news = computed(() => cards.value.filter(({ id }) => game.ui.announcedRequests.includes(id)))
/** It waits while the player builds, answers a question or reads something larger. */
const isFree = computed(() => !game.ui.tool && !game.ui.dialog && !view.pulledShaft.value && !isSheetLarge.value && !celebration.value && starMoment.value === undefined)
const card = computed(() => (isFree.value ? news.value[0] : undefined))
const others = computed(() => (news.value.length > 1 ? `, et ${plural(news.value.length - 1, 'autre')}` : ''))

watch([() => card.value !== undefined, () => news.value.length], ([isShown], _, onCleanup) => {
  if (!isShown) return
  const timer = setTimeout(() => (game.ui.announcedRequests = []), SHOWN_MS)
  onCleanup(() => clearTimeout(timer))
}, { immediate: true })
</script>

<template>
  <div role="status">
    <button v-if="card" class="leather arrival" :class="{ pressing: card.isPressing }" data-test="arrival" @click="emit('show', card.id)">
      <ProblemSign v-if="card.sign" :kind="card.sign" :size="30" /><AppIcon v-else :name="card.icon" :size="28" />
      <span><b><FineText :text="card.title" /></b><span class="from">{{ card.summary }}{{ others }}</span></span>
      <span class="see">Voir</span>
    </button>
  </div>
</template>

<style scoped>
.arrival { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--s-m); width: 100%; max-width: 460px; min-height: var(--h-tall); padding: var(--s-s) var(--s-s) var(--s-s) var(--s-m); line-height: var(--lh-label); border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, 0 0 0 1px #d9b26f99, var(--shadow-panel); animation: arrive .3s ease-out; }
@keyframes arrive { from { translate: 0 16px; opacity: 0; } }
.icon { color: var(--lamp); }
b, .from { display: block; }
.from { font-size: var(--t-legend); color: var(--soft); }
.see { display: grid; place-items: center; min-height: 36px; padding: 0 var(--pad-button); font-weight: 600; color: var(--ink); background: var(--brass); border-radius: var(--radius); }
.pressing { color: var(--alert-ink); background: var(--alert-fill); box-shadow: inset 0 0 0 1.5px var(--rim), 0 0 0 1px var(--outline), var(--shadow-panel); }
.pressing .from { color: inherit; }
</style>
