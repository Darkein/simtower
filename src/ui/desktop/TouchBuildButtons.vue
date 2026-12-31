<script setup lang="ts">
import { computed } from 'vue'
import { DEMOLISH_TEXTS } from '../../data/texts.ts'
import { designate } from '../building.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'

/** On a touch screen, nothing is built before it is confirmed. « Annuler » would seem to take back the room just built. */
const { game, view, followGhost } = useUi()
const placement = computed(() => view.placement.value)
const isShaft = computed(() => placement.value?.command?.type === 'buildShaft')
const condemned = computed(() => (placement.value?.target && game.building.value ? designate(placement.value.target, game.building.value) : undefined))
function move(cells: number, floors: number): void {
  if (isShaft.value && floors !== 0) view.stretchGhost('top', floors)
  else view.nudgeGhost(cells, floors)
  followGhost()
}
</script>

<template>
  <div v-if="placement" class="leather buttons" role="group" aria-label="Placer">
    <template v-if="placement.command">
      <button class="button" aria-label="Vers la gauche" data-test="ghost-left" @click="move(-1, 0)"><AppIcon name="left" /></button>
      <button class="button" aria-label="Vers la droite" data-test="ghost-right" @click="move(1, 0)"><AppIcon name="right" /></button>
      <button class="button" :aria-label="isShaft ? 'Un étage de plus en haut' : 'Un étage plus haut'" data-test="ghost-up" @click="move(0, 1)"><AppIcon name="up" /></button>
      <button class="button" :aria-label="isShaft ? 'Un étage de moins en haut' : 'Un étage plus bas'" data-test="ghost-down" @click="move(0, -1)"><AppIcon name="down" /></button>
    </template>
    <button class="button outlined" data-test="ghost-cancel" @click="view.cancelGhost()">Fermer</button>
    <button class="button major medium" data-test="ghost-confirm" :disabled="!placement.canConfirm && !placement.isAsking" @click="view.confirmGhost()">{{ placement.target ? (condemned?.action ?? DEMOLISH_TEXTS.name) : 'Construire' }}</button>
  </div>
</template>

<style scoped>
.buttons { display: flex; align-items: center; gap: var(--s-s); padding: var(--s-s) var(--s-s); border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, 0 0 0 1px #d9b26f99, var(--shadow-panel); }
</style>
