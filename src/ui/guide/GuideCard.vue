<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { GUIDE_WORDS, OUTCOME_WORDS } from '../../data/guideTexts.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import PaintedCanvas from '../parts/PaintedCanvas.vue'
import { guideCardCount } from './celebrations.ts'
import { useGuide, useGuideMark } from './guide.ts'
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
onBeforeUnmount(() => guideCardCount.value--)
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
          <button class="button quiet" data-test="guide-stop" @click="stop">{{ isCompact ? GUIDE_WORDS.stopShort : GUIDE_WORDS.stop }}</button>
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
.full.passed .reward { font-size: 21px; margin: 12px 0 4px; }
.full .portrait { align-content: end; justify-content: center; }
.full .words { padding: 11px 14px 13px; }
.kind { font-size: var(--t-note); line-height: 1.2; font-weight: 600; padding-right: 36px; }
h3 { font: 400 var(--t-title)/1.05 var(--title); margin: 6px 0; }
.todo { font-size: var(--t-strong); font-weight: 600; line-height: 1.25; }
.why { margin-top: 6px; line-height: 1.25; }
.reward { margin-top: 6px; font-size: var(--t-note); font-weight: 600; color: var(--plus); }
.full .progress { margin-top: 6px; }
.progress { justify-self: start; display: inline-block; padding: 2px 9px 3px; font-size: var(--t-note); font-weight: 700; line-height: 1.2; white-space: nowrap; color: var(--ivory); background: var(--leather) 0 0 / 256px; border-radius: 9px; }
.answers { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 11px; }
.quiet { padding: 0 6px; font-weight: 500; text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
.fold { position: absolute; right: 0; top: 0; }
.full .stamped { position: absolute; right: 16px; bottom: 13px; }
.passed { box-shadow: 0 0 0 3px var(--lamp), 0 0 0 4.5px #14060d, 0 14px 26px #000b, 0 0 34px #ffc77a66; }

.short { grid-template-columns: 50px minmax(0, 1fr) auto; align-items: center; min-height: 54px; padding-right: 9px; }
.short .portrait { height: 54px; align-content: start; justify-content: center; padding-top: 5px; }
.short .words { padding: 5px 8px 6px 10px; }
.short .title { font: 400 21px/1.05 var(--title); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.line { display: block; margin-top: 2px; font-size: var(--t-note); line-height: 1.2; font-stretch: 90%; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; }
.passed .line { -webkit-line-clamp: 2; }
/* Beside a wide sheet the card is narrow, but it may be taller. */
.desktop .short .top { flex-wrap: wrap; gap: 3px 9px; }
.desktop .short .line { -webkit-line-clamp: 3; }
.top { display: flex; align-items: center; gap: 9px; }
.short .progress { padding: 1px 7px 2px; font-size: var(--t-legend); }
.small { grid-template-columns: 68px 1fr; }
.small .words { padding: 9px 12px 11px; }
.small h3 { margin: 3px 0 4px; }
.small .why { font-size: var(--t-note); }
</style>
