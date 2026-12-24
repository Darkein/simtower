<script setup lang="ts">
import type { IconName } from '../icons.ts'
import KeyTag from '../parts/KeyTag.vue'
import FineText from '../parts/FineText.vue'
import FoldButton from './FoldButton.vue'

defineProps<{ title: string; subtitle?: string; floor?: string; icon?: IconName; canFold?: boolean }>()
const isUnfolded = defineModel<boolean>('unfolded', { default: false })
</script>

<template>
  <header :class="{ tagged: floor || icon }">
    <KeyTag v-if="floor || icon" :floor="floor" :icon="icon" />
    <h2><FineText :text="title" /></h2>
    <FoldButton v-if="canFold" v-model="isUnfolded" folded-label="Détails" class="fold" />
    <p v-if="subtitle" class="second">{{ subtitle }}</p>
    <div class="side"><slot /></div>
  </header>
</template>

<style scoped>
header { margin: 0 20px; padding: 12px 0 9px; display: grid; grid-template-columns: 1fr auto; align-items: center; column-gap: 14px; border-bottom: 4px double var(--gold); }
h2 { font: 400 30px/1 var(--title); }
.second { grid-column: 1; margin-top: 3px; font-size: 16px; line-height: 1.2; }
.side { grid-column: 2; grid-row: 1 / 3; }
.tagged { grid-template-columns: auto 1fr auto; align-items: start; padding: 0 0 6px; }
.tagged .key-tag { grid-row: 1 / 3; }
.tagged h2 { margin-top: 13px; }
.tagged .second { grid-column: 2 / 4; }
.fold { margin: 9px -8px -12px 0; }
.side:empty { display: none; }
</style>
