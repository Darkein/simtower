<script setup lang="ts">
import type { RoomDetail } from '../../worker/protocol.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { useCrew, useStaff } from '../staff.ts'

/** The team of a room: its size, who is there, what it changes. `isShort` keeps the size and the present shift. */
const { detail, isShort } = defineProps<{ detail: RoomDetail; isShort?: boolean }>()
const { setTeam, open } = useStaff()
const { word, count, shifts, vacancy, effect, pay, lock, morale } = useCrew(() => detail)
</script>

<template>
  <div v-if="detail.crew" class="crew" :class="{ section: !isShort }" data-test="crew">
    <div class="head">
      <p class="title">Équipe</p>
      <div v-if="detail.crew.limits" class="stepper">
        <button class="button outlined" :aria-label="`Retirer un ${word}`" data-test="team-less" :disabled="detail.crew.posts <= detail.crew.limits.min || lock !== undefined" @click="setTeam(detail.id, detail.crew.posts - 1)"><AppIcon name="minus" /></button>
        <DigitText :text="detail.crew.posts" size="l" data-test="team" />
        <button class="button outlined" :aria-label="`Ajouter un ${word}`" data-test="team-more" :disabled="detail.crew.posts >= detail.crew.limits.max" @click="setTeam(detail.id, detail.crew.posts + 1)"><AppIcon name="plus" /></button>
      </div>
      <b v-else>{{ count }}</b>
    </div>
    <p v-if="lock" class="second lock" data-test="team-lock"><FineText :text="lock" /></p>
    <ul>
      <template v-for="{ hours, people, isNow } in shifts" :key="hours"><li v-if="!isShort || isNow" :class="{ second: !isNow }"><span class="hours">{{ hours }}</span><span>{{ people }}</span></li></template>
    </ul>
    <p v-if="morale" class="morale" data-test="crew-morale"><span>Moral</span><span :class="{ loss: morale.isAngry }">{{ morale.word }}, {{ morale.value }}</span></p>
    <p v-if="vacancy" class="loss vacancy" data-test="vacancy">{{ vacancy }}</p>
    <template v-if="!isShort">
      <p v-if="effect" class="effect" data-test="crew-effect">{{ effect }}</p>
      <button class="button link" data-test="crew-staff" @click="open"><span>{{ pay }}</span><AppIcon name="right" :size="18" /></button>
    </template>
  </div>
</template>

<style scoped>
.crew { line-height: var(--lh-label); }
.head { display: grid; grid-template-columns: 1fr auto; align-items: center; min-height: var(--h-line); }
.stepper { display: grid; grid-template-columns: auto 40px auto; align-items: center; justify-items: center; }
.stepper .button { padding: 0; }
li, .morale { display: flex; justify-content: space-between; gap: var(--s-s); padding: var(--s-xs) 0; }
.hours { white-space: nowrap; }
li > :last-child { text-align: right; }
.vacancy { font-weight: 600; }
.lock { font-size: var(--t-legend); }
.vacancy, .effect { margin-top: var(--s-xs); }
.link { justify-content: flex-start; white-space: normal; text-align: left; }
</style>
