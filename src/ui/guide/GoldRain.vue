<script setup lang="ts">
/** Gold and ivory paper falls once over the whole screen. Nothing falls when the player wants no motion. */
const SPARKS = 26
const styleOf = (index: number) => ({ left: `${(index * 37) % 100}%`, animationDelay: `${((index * 53) % 90) / 60}s`, animationDuration: `${2.2 + ((index * 29) % 14) / 10}s` })
</script>

<template>
  <div class="rain" aria-hidden="true"><i v-for="index in SPARKS" :key="index" :style="styleOf(index)"></i></div>
</template>

<style scoped>
.rain { position: absolute; inset: 0; z-index: 9; overflow: hidden; pointer-events: none !important; }
i { position: absolute; top: -12px; width: 7px; height: 12px; background: var(--brass); box-shadow: 0 0 0 1px #14060d66; animation: fall linear 2 both; }
i:nth-child(3n) { background: var(--cord); }
i:nth-child(4n) { background: var(--ivory); width: 9px; height: 7px; }
@keyframes fall { from { transform: translateY(0) rotate(0); } to { transform: translateY(105vh) rotate(760deg); } }
:global(.calm-motion .rain) { display: none; }
@media (prefers-reduced-motion: reduce) { .rain { display: none; } }
</style>
