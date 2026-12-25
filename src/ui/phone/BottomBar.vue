<script setup lang="ts">
import { plural } from '../../data/texts.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import { useRequests } from '../requests.ts'
import SpeedKey from './SpeedKey.vue'

const { game, vCover } = useUi()
const { cards, placelessIncident } = useRequests()
const toggle = (panel: 'build' | 'views' | 'requests') => game.openPanel(game.ui.panel === panel ? undefined : panel)
</script>

<template>
  <nav v-cover="$attrs['data-side'] === 'right' ? 'right' : 'bottom'" class="leather bar" aria-label="Commandes" data-test="bar">
    <SpeedKey />
    <button class="key" data-test="open-views" :aria-expanded="game.ui.panel === 'views'" @click="toggle('views')"><AppIcon name="views" />Vues</button>
    <button class="button major" data-test="open-build" @click="toggle('build')"><AppIcon name="plus" :size="20" />Construire</button>
    <button class="key" data-test="open-requests" :aria-label="`${plural(cards.length, 'demande')}${placelessIncident ? ', dont un incident sans étage' : ''}`" @click="toggle('requests')">
      <span class="count"><AppIcon name="requests" /><DigitText v-if="cards.length > 0" :text="cards.length" data-test="request-count" /><i v-if="placelessIncident" class="placeless">!</i></span>Demandes
    </button>
    <button class="key" data-test="open-menu" @click="game.ui.dialog = 'menu'"><AppIcon name="menu" />Menu</button>
  </nav>
</template>

<style scoped>
.bar { position: absolute; inset: auto 0 0; z-index: 3; height: var(--foot); padding: 3px max(4px, 50% - 280px) 0; display: grid; grid-template-columns: 1fr 1fr minmax(128px, 144px) 1fr 1fr; align-items: start; box-shadow: inset 0 1px #d9b26f99, 0 -1px #14060d; }
.key { height: 44px; display: grid; justify-items: center; align-content: center; gap: 3px; font-size: 14px; font-stretch: 84%; line-height: 14px; border-radius: var(--radius); }
.key .icon { color: var(--lamp); }
.key[aria-expanded='true'] { color: var(--ink); background: var(--brass); }
.key[aria-expanded='true'] .icon { color: inherit; }
.count { display: flex; align-items: center; gap: 3px; }
.count .digits { --t: 22px; }
.placeless { width: 18px; height: 18px; display: grid; place-items: center; font: 700 15px/1 var(--text); color: var(--alert-ink); background: var(--alert-fill); border-radius: 50%; box-shadow: 0 0 0 1.5px var(--rim); }
.major { margin: 0 9px; gap: 4px; padding: 0 4px 0 0; font-size: 22px; }
@media (max-width: 339px) {
  .bar { grid-template-columns: 1fr 1fr 104px 1fr 1fr; }
  .major { margin: 0 4px; padding: 0; font-size: 20px; }
  .major .icon { display: none; }
}
.landscape .bar { inset: 0 0 0 auto; width: var(--bar); height: auto; grid-template-columns: 1fr; grid-auto-rows: 1fr; align-items: stretch; gap: 2px; padding: 3px calc(3px + var(--safe-right)) calc(3px + var(--safe-bottom)) 3px; box-shadow: inset 1px 0 #d9b26f99, -1px 0 #14060d; }
.landscape .key { height: auto; }
.landscape .major { order: -1; min-height: 0; margin: 0; flex-direction: column; gap: 0; padding: 0; font-size: 15px; }
</style>
