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
    <button data-test="open-views" :aria-expanded="game.ui.panel === 'views'" @click="toggle('views')"><AppIcon name="views" />Vues</button>
    <button class="button major" data-test="open-build" @click="toggle('build')"><AppIcon name="plus" />Construire</button>
    <button data-test="open-requests" :aria-label="`${plural(cards.length, 'demande')}${placelessIncident ? ', dont un incident sans étage' : ''}`" @click="toggle('requests')"><AppIcon name="requests" /><DigitText :text="cards.length" data-test="request-count" /><span>{{ cards.length > 1 ? 'Demandes' : 'Demande' }}</span><i v-if="placelessIncident" class="placeless">!</i></button>
    <button data-test="open-menu" @click="game.ui.dialog = 'menu'"><AppIcon name="menu" />Menu</button>
  </nav>
</template>

<style scoped>
.bar { position: absolute; inset: auto 0 0; z-index: 3; height: calc(62px + var(--safe-bottom)); padding: 4px 6px 0; display: grid; grid-template-columns: 56px 46px 1fr 78px 48px; align-items: start; box-shadow: inset 0 1px #d9b26f99, 0 -2px #14060d; }
.bar > button:not(.major) { position: relative; height: 58px; display: grid; justify-items: center; align-content: end; gap: 5px; padding-bottom: 5px; font-size: var(--t-note); line-height: 1; border-radius: var(--radius); }
.bar > button:not(.major) .icon { width: 30px; height: 30px; color: var(--lamp); }
.bar > button .digits { position: absolute; right: 4px; top: 5px; --t: 26px; }
.bar [aria-expanded='true'] { color: var(--ink); background: var(--brass); }
.bar > [aria-expanded='true'] .icon { color: inherit !important; }
.major { min-height: 54px; margin: 2px 5px 0; gap: 5px; padding: 0 2px 0 0; font-size: var(--t-title); }
.placeless { position: absolute; left: 6px; top: 6px; width: 18px; height: 18px; display: grid; place-items: center; font: 700 15px/1 var(--text); color: var(--alert-ink); background: var(--alert-fill); border-radius: 50%; box-shadow: 0 0 0 1.5px var(--rim); }
.narrow .bar { grid-template-columns: 52px 44px 1fr 75px 44px; padding: 4px 4px 0; }
.narrow .major { font-size: 21px; margin: 2px 3px 0; gap: 3px; }
.landscape .bar { inset: 0 0 0 auto; width: var(--bar); height: auto; grid-template-columns: 1fr; grid-auto-rows: 1fr; align-items: stretch; gap: 2px; padding: 4px calc(3px + var(--safe-right)) calc(4px + var(--safe-bottom)) 3px; box-shadow: inset 1px 0 #d9b26f99, -2px 0 #14060d; }
.landscape .bar > button:not(.major) { height: auto; align-content: center; padding: 0; }
.landscape .major { order: -1; min-height: 0; margin: 2px 0; flex-direction: column; gap: 0; font-size: 17px; }
.landscape .bar > button .digits { right: 8px; }
</style>
