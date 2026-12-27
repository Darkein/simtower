<script setup lang="ts">
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import { useRequests } from '../requests.ts'
import SpeedKey from './SpeedKey.vue'

const { game, vCover } = useUi()
const { cards, countLabel, newMark, placelessIncident } = useRequests()
const toggle = (panel: 'build' | 'views' | 'requests') => game.openPanel(game.ui.panel === panel ? undefined : panel)
</script>

<template>
  <nav v-cover="$attrs['data-side'] === 'right' ? 'right' : 'bottom'" class="leather bar" aria-label="Commandes" data-test="bar">
    <SpeedKey />
    <button class="key" data-test="open-views" :aria-expanded="game.ui.panel === 'views'" @click="toggle('views')"><AppIcon name="views" :size="20" />Vues</button>
    <button class="button major" data-test="open-build" @click="toggle('build')"><AppIcon name="plus" :size="18" />Construire</button>
    <button class="key" data-test="open-requests" :aria-label="`${countLabel}${placelessIncident ? `, dont « ${placelessIncident} »` : ''}`" @click="toggle('requests')">
      <span class="count"><AppIcon name="requests" :size="20" /><DigitText v-if="cards.length > 0" :text="cards.length" :class="newMark" data-test="request-count" /><i v-if="placelessIncident" class="placeless">!</i></span>Demandes
    </button>
    <button class="key" data-test="open-menu" @click="game.ui.dialog = 'menu'"><AppIcon name="menu" :size="20" />Menu</button>
  </nav>
</template>

<style scoped>
.bar { position: absolute; inset: auto 0 0; z-index: 3; height: var(--foot); padding: 0 max(var(--s-xs), 50% - 280px); display: grid; grid-template-columns: 67px minmax(44px, 1fr) 118px minmax(70px, 1.4fr) minmax(44px, 1fr); align-items: center; box-shadow: inset 0 1px #d9b26f99, 0 -1px #14060d; column-gap: var(--s-hair); }
.key { height: 44px; display: grid; justify-items: center; align-content: center; gap: var(--s-hair); font-size: var(--t-legend); font-stretch: var(--w-narrow); line-height: var(--lh-title); border-radius: var(--radius); }
.key .icon { color: var(--lamp); }
.key[aria-expanded='true'] { color: var(--lamp); box-shadow: inset 0 -2px var(--lamp); }
.count { display: flex; align-items: center; gap: var(--s-xs); }
.count .digits { --t: var(--n-s); }
/* Until they are read. */
.count :is(.new, .pressing) { padding: var(--s-xs); color: var(--ink); background: var(--brass); border-radius: var(--radius); }
.count .pressing { color: var(--alert-ink); background: var(--alert-fill); box-shadow: 0 0 0 1.5px var(--rim); }
.placeless { width: 18px; height: 18px; display: grid; place-items: center; font: 700 var(--t-legend)/var(--lh-title) var(--text); color: var(--alert-ink); background: var(--alert-fill); border-radius: 50%; box-shadow: 0 0 0 1.5px var(--rim); }
.major { gap: var(--s-xs); padding: 0; font-size: var(--t-title-s); }
@media (max-width: 339px) {
  .bar { grid-template-columns: 67px 44px 85px 64px 44px; }
  .major { font-size: var(--t-title-xs); }
  .major .icon { display: none; }
  .key { font-stretch: var(--w-tight); }
}
.landscape .bar { inset: 0 0 0 auto; width: var(--bar); height: auto; grid-template-columns: 1fr; grid-auto-rows: 1fr; align-items: stretch; gap: var(--s-hair); padding: var(--s-xs) calc(var(--s-xs) + var(--safe-right)) calc(var(--s-xs) + var(--safe-bottom)) var(--s-xs); box-shadow: inset 1px 0 #d9b26f99, -1px 0 #14060d; }
.landscape .key { height: auto; }
.landscape .major { order: -1; min-height: 0; flex-direction: column; gap: 0; font-size: var(--t-legend); }
</style>
