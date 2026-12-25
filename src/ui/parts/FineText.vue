<script setup lang="ts">
import { computed } from 'vue'
import { splitOrdinals } from '../typography.ts'

/** After a hyphen, it forbids to cut: « tire-le » and « rez-de-chaussée » stay whole. */
const WORD_JOINER = '\u2060'
const { text } = defineProps<{ text: string }>()
const pieces = computed(() => splitOrdinals(text.replace(/-(?=\p{L})/gu, `-${WORD_JOINER}`)))
</script>

<template><span><template v-for="(piece, index) in pieces" :key="index"><sup v-if="index % 2">{{ piece }}</sup><template v-else>{{ piece }}</template></template></span></template>
