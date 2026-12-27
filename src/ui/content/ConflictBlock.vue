<script setup lang="ts">
import { STRIKE } from '../../data/staff.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { useStaff, type ConflictView } from '../staff.ts'

/** Why a trade stops working, and what would change its mind. There is nothing to accept: the remedies are elsewhere. */
defineProps<{ conflict: ConflictView; isShort?: boolean }>()
const { game } = useUi()
const { openTrade } = useStaff()
</script>

<template>
  <div class="conflict-block" data-test="conflict">
    <ul v-if="!isShort">
      <li v-for="{ name, points, remedy } in conflict.causes" :key="name"><span><b>{{ name }}</b><span v-if="remedy" class="second">{{ remedy }}</span></span><DigitText :text="points" class="loss" /></li>
    </ul>
    <p class="expected"><b>Moral prévu</b><DigitText :text="conflict.expected" size="m" :class="conflict.isWon ? 'plus' : 'loss'" /><span class="second">il faut {{ STRIKE.peace }}</span></p>
    <template v-if="!isShort">
      <p v-if="conflict.levers"><FineText :text="conflict.levers" /></p>
      <p><FineText :text="conflict.outcome" /></p>
    </template>
    <button v-if="game.ui.panel !== 'staff'" class="button outlined" data-test="conflict-staff" @click="openTrade(conflict.trade)"><AppIcon name="staff" />Voir le personnel</button>
  </div>
</template>

<style scoped>
.conflict-block { display: grid; gap: var(--s-s); margin-top: var(--s-s); line-height: var(--lh-label); }
li { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: var(--s-s); padding: var(--s-xs) 0; border-top: 1px solid var(--paper-line); }
li .second { display: block; font-size: var(--t-legend); }
.expected { display: flex; align-items: baseline; gap: var(--s-s); padding-top: var(--s-s); border-top: 1px solid var(--gold); }
.expected b { margin-right: auto; }
.expected .second { font-size: var(--t-legend); }
</style>
