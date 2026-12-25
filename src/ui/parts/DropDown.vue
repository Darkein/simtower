<script setup lang="ts" generic="Value extends string">
defineProps<{ options: readonly { value: Value; name: string }[]; chosen: Value; label?: string }>()
const emit = defineEmits<{ choose: [value: Value] }>()
</script>

<template>
  <select :value="chosen" :aria-label="label" @change="emit('choose', ($event.target as HTMLSelectElement).value as Value)">
    <option v-for="{ value, name } in options" :key="value" :value="value">{{ name }}</option>
  </select>
</template>

<style scoped>
select { appearance: none; min-height: var(--target); width: 100%; padding: 0 var(--s-xl) 0 var(--s-s); font-weight: 600; border: 1.5px solid var(--paper-edge); border-radius: var(--radius); cursor: pointer; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%232b2118' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") right 4px center / 18px no-repeat #fff3; }
option { color: #2b2118; background: #f6ecd5; }
</style>
