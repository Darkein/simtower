<script setup lang="ts">
defineProps<{ label: string }>()
const isChecked = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="check"><input v-model="isChecked" type="checkbox" /> {{ label }}</label>
</template>

<style scoped>
.check { display: flex; align-items: center; gap: var(--s-m); min-height: var(--target); cursor: pointer; }
input { appearance: none; flex: none; width: 26px; height: 26px; border: 1.5px solid currentColor; border-radius: 3px; background: #fff6; cursor: pointer; }
.leather input { border-color: var(--lamp); background: #fff1; }
input:checked { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23f3e7cd' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 12.5 4.5 4.5L19 7.5'/%3E%3C/svg%3E") center / 22px no-repeat, var(--leather) 0 0 / 256px; }
</style>
