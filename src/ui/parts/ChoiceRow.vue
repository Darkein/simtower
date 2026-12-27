<script setup lang="ts" generic="Value extends string">
/** A few exclusive choices side by side, each with its price under its name when it has one. */
defineProps<{ label: string; options: readonly { value: Value; name: string; about?: string; detail?: string; isDisabled?: boolean }[]; chosen: Value }>()
const emit = defineEmits<{ choose: [value: Value] }>()
</script>

<template>
  <div class="choice-row" role="group" :aria-label="label">
    <button v-for="{ value, name, about, detail, isDisabled } in options" :key="value" class="button" :aria-pressed="value === chosen" :title="about" :disabled="isDisabled" :data-test="`choose-${value}`" @click="emit('choose', value)"><span>{{ name }}<span v-if="detail" class="detail">{{ detail }}</span></span></button>
  </div>
</template>

<style scoped>
.choice-row { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; margin-top: var(--s-xs); }
.button { padding: 0 var(--s-s); text-align: center; line-height: var(--lh-label); }
.detail { display: block; font-size: var(--t-legend); font-weight: 500; }
[aria-pressed='true'] { background: var(--leather) 0 0 / 256px; color: var(--ivory); }
</style>
