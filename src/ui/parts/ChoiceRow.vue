<script setup lang="ts" generic="Value extends string">
/** A few exclusive choices side by side. */
defineProps<{ label: string; options: readonly { value: Value; name: string; about?: string }[]; chosen: Value }>()
const emit = defineEmits<{ choose: [value: Value] }>()
</script>

<template>
  <div class="choice-row" role="group" :aria-label="label">
    <button v-for="{ value, name, about } in options" :key="value" class="button" :aria-pressed="value === chosen" :title="about" @click="emit('choose', value)">{{ name }}</button>
  </div>
</template>

<style scoped>
.choice-row { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; margin-top: var(--s-xs); }
.button { padding: 0 var(--s-s); }
[aria-pressed='true'] { background: var(--leather) 0 0 / 256px; color: var(--ivory); }
</style>
