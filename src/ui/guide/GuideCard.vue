<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { GUIDE_WORDS, OUTCOME_WORDS } from '../../data/guideTexts.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import PaintedCanvas from '../parts/PaintedCanvas.vue'
import { guideCardCount } from './celebrations.ts'
import { isCardOverTower, readCard, useGuide, useGuideMark } from './guide.ts'
import StampMark from './StampMark.vue'

/** What Odette says now. Compact, it holds in two lines and unfolds when touched. */
const { isCompact } = defineProps<{ isCompact?: boolean }>()
const { game, view, lookAt } = useUi()
const { card, step, note, act } = useGuide()
const mark = useGuideMark()
const isUnfolded = ref(!isCompact)
const isFull = computed(() => isUnfolded.value && !(isCompact && card.value?.stamp))
const PORTRAIT_SCALE = 2
const fullScale = computed(() => (isCompact ? PORTRAIT_SCALE : PORTRAIT_SCALE + 1))

/** On a small screen, the tower comes back in sight as soon as Odette moves on. */
watch(() => card.value?.key, () => isCompact && (isUnfolded.value = false))
watch(() => isCompact, () => (isUnfolded.value = !isCompact))
watch([isFull, () => card.value?.key], () => {
  if (isFull.value && card.value && !card.value.stamp) readCard.value = card.value.key
  isCardOverTower.value = Boolean(isCompact && isFull.value)
}, { immediate: true })

function show(): void {
  if (!mark.value) return
  const { x, width, bottomFloor, topFloor } = mark.value
  const { basements } = game.building.value!.size
  if (isCompact) isUnfolded.value = false
  lookAt(() => view.centerOn(x + width / 2, basements + (bottomFloor + topFloor) / 2))
}
function stop(): void {
  void act('stop')
  game.toast(GUIDE_WORDS.stopped)
}
onMounted(() => guideCardCount.value++)
onBeforeUnmount(() => {
  guideCardCount.value--
  isCardOverTower.value = false
})
</script>

<template>
  <button v-if="card && !isFull" class="paper guide-card short" :class="{ passed: card.stamp }" data-test="odette" aria-expanded="false" :aria-label="`${card.title}. ${card.reminder}. Déplier`" @click="isUnfolded = true">
    <span class="portrait"><PaintedCanvas subject="odette" :paint="(canvas) => view.drawFigurePicture(canvas, 'odette')" :scale="PORTRAIT_SCALE" /></span>
    <span class="words" aria-live="polite">
      <span class="top"><b class="title"><FineText :text="card.title" /></b><span v-if="card.progress && !card.stamp" class="progress"><FineText :text="card.progress" /></span></span>
      <span class="line"><FineText :text="card.reminder" /></span>
    </span>
    <StampMark v-if="card.stamp" :key="card.key" :word="OUTCOME_WORDS.done" is-small class="stamped" />
    <AppIcon v-else name="up" :size="18" />
  </button>
  <article v-else-if="card" class="paper guide-card full" :class="{ passed: card.stamp, small: isCompact }" data-test="odette" aria-live="polite">
    <span class="portrait"><PaintedCanvas subject="odette" :paint="(canvas) => view.drawFigurePicture(canvas, 'odette')" :scale="fullScale" /></span>
    <div class="words">
      <p class="kind">{{ card.from }}</p>
      <h3><FineText :text="card.title" /></h3>
      <p class="todo"><FineText :text="card.todo" /></p>
      <p v-if="card.progress" class="progress"><FineText :text="card.progress" /></p>
      <p v-if="card.why" class="second why"><FineText :text="card.why" /></p>
      <p v-if="card.reward" class="reward"><FineText :text="card.reward" /></p>
      <div v-if="!card.stamp" class="answers">
        <button v-if="mark" class="button strong" data-test="guide-show" @click="show">{{ GUIDE_WORDS.show }}</button>
        <button v-if="note" class="button outlined" data-test="guide-close-note" @click="act('closeNote')">{{ GUIDE_WORDS.close }}</button>
        <template v-else>
          <button v-if="step !== 'lift'" class="button outlined" data-test="guide-skip" @click="act('skip')">{{ GUIDE_WORDS.skip }}</button>
          <button class="button quiet" data-test="guide-stop" @click="stop">{{ GUIDE_WORDS.stopShort }}</button>
        </template>
      </div>
    </div>
    <StampMark v-if="card.stamp" :key="card.key" :word="OUTCOME_WORDS.done" class="stamped" />
    <button v-else class="button bare fold" aria-label="Replier" data-test="fold-odette" @click="isUnfolded = false"><AppIcon name="down" :size="20" /></button>
  </article>
</template>

<style scoped>
.guide-card { position: relative; display: grid; width: 100%; border-radius: 4px; }
.portrait { display: grid; overflow: hidden; background: var(--walnut) 0 0 / 300px 1000px; border-radius: 4px 0 0 4px; border-right: 2px solid var(--gold); }
.full { grid-template-columns: 96px 1fr; }
.full.passed .reward { font-size: var(--t-title-s); margin: var(--s-m) 0 var(--s-xs); }
.full .portrait { align-content: end; justify-content: center; }
.full .words { padding: var(--pad-card); }
.kind { font-size: var(--t-legend); line-height: var(--lh-label); font-weight: 600; padding-right: 40px; }
h3 { font: 400 var(--t-title)/var(--lh-title) var(--title); margin: var(--s-s) 0; }
.todo { font-size: var(--t-strong); font-weight: 600; line-height: var(--lh-label); }
.why { margin-top: var(--s-s); line-height: var(--lh-label); }
.reward { margin-top: var(--s-s); font-size: var(--t-text); font-weight: 600; color: var(--plus); }
.full .progress { margin-top: var(--s-s); }
.progress { justify-self: start; display: inline-block; padding: var(--s-hair) var(--s-s); font-size: var(--t-legend); font-weight: 700; line-height: var(--lh-label); white-space: nowrap; color: var(--ivory); background: var(--leather) 0 0 / 256px; border-radius: 9px; }
.answers { display: flex; flex-wrap: wrap; gap: var(--s-s); margin-top: var(--s-m); }
.quiet { padding: 0 var(--s-xs); font-weight: 500; text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
.fold { position: absolute; right: 0; top: 0; }
.full .stamped { position: absolute; right: 16px; bottom: 13px; }
.passed { box-shadow: 0 0 0 3px var(--lamp), 0 0 0 4.5px #14060d, 0 14px 26px #000b, 0 0 34px #ffc77a66; }

.short { grid-template-columns: 50px minmax(0, 1fr) auto; align-items: center; min-height: var(--h-tall); padding-right: var(--s-s); }
.short .portrait { height: var(--h-tall); align-content: start; justify-content: center; padding-top: var(--s-xs); }
.short .words { padding: var(--s-xs) var(--s-s) var(--s-xs) var(--s-s); }
/* Its box goes down to the tails of the letters, which it would cut, without taking more room. */
.short .title { padding-bottom: var(--s-hair); margin-bottom: calc(-1 * var(--s-hair)); font: 400 var(--t-title-s)/var(--lh-title) var(--title); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.line { display: block; margin-top: var(--s-hair); font-size: var(--t-legend); line-height: var(--lh-label); font-stretch: var(--w-narrow); overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; }
.passed .line { -webkit-line-clamp: 2; }
/* Beside a wide sheet the card is narrow, but it may be taller. */
.desktop .short .top { flex-wrap: wrap; gap: var(--s-hair) var(--s-s); }
.desktop .short .line { -webkit-line-clamp: 3; }
.top { display: flex; align-items: center; gap: var(--s-s); }
.short .progress { padding: var(--s-hair) var(--s-s); font-size: var(--t-legend); }
.small { grid-template-columns: 68px 1fr; }
.small .words { padding: var(--s-s) var(--pad-card) var(--pad-card); }
.small h3 { margin: var(--s-hair) 0 var(--s-xs); }
.small .todo { font-size: var(--t-text); }
.phone .short .title { font-size: var(--t-title-xs); }
.small .why { font-size: var(--t-legend); }
/* Wide and low: what is done goes to the right of the first line. */
@media (min-width: 500px) { .small .progress { position: absolute; top: var(--s-s); right: 48px; margin: 0; } }
@media (max-width: 339px) {
  .short .top { flex-wrap: wrap; gap: var(--s-hair) var(--s-s); }
  .line { -webkit-line-clamp: 2; }
  .small { grid-template-columns: 56px 1fr; }
  .small .kind { font-stretch: var(--w-narrow); }
  .small .answers { gap: var(--s-xs); }
  .small .answers .button { padding: 0 var(--s-s); }
  .small .answers .quiet { padding: 0; }
}
</style>
