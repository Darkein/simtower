<script setup lang="ts">
defineProps<{ label: string }>()
const emit = defineEmits<{ pick: [event: Event] }>()
</script>

<template>
  <label class="button outlined file">{{ label }}<input type="file" accept=".json,application/json" data-test="import" @change="emit('pick', $event)" /></label>
</template>

<style scoped>
.file { position: relative; cursor: pointer; }
input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.file:focus-within { outline: 3px solid var(--ring, #ffe3ab); outline-offset: 2px; }
</style>
