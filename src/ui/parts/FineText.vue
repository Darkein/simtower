<script setup lang="ts">
import { computed } from 'vue'
import { splitOrdinals } from '../typography.ts'

const { text } = defineProps<{ text: string }>()
const pieces = computed(() => splitOrdinals(text))
</script>

<template><span><template v-for="(piece, index) in pieces" :key="index"><sup v-if="index % 2">{{ piece }}</sup><template v-else>{{ piece }}</template></template></span></template>
