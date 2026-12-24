<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useUi } from '../context.ts'
import { useDialogFocus } from '../dialogFocus.ts'
import FineText from '../parts/FineText.vue'
import PaintedCanvas from '../parts/PaintedCanvas.vue'
import { usePolicyChoice } from '../policies.ts'

/** Chosen on leather, read on paper. */
const { view } = useUi()
const { picked, pickedName, options, close, confirm } = usePolicyChoice()
const dialog = useTemplateRef('dialog')
useDialogFocus(dialog)
</script>

<template>
  <div class="veil" @click.self="close">
    <section ref="dialog" class="walnut flat frame scrolls" role="dialog" aria-modal="true" tabindex="-1" aria-label="Politique de la tour" data-test="dialog">
      <div class="leather">
        <h1>Quelle tour veux-tu bâtir ?</h1>
        <p class="rule">Ce choix est définitif : les deux autres pièces resteront fermées dans cette partie. Deux politiques de la même colonne fixent la vocation de la tour, et son grand projet.</p>
        <div class="cards" role="group" aria-label="Politiques">
          <button v-for="{ id, room, name, about, vocation, unlocks, effect, already } in options" :key="id" class="paper card" :aria-pressed="picked === id" :data-test="`policy-${id}`" @click="picked = id">
            <span class="window"><PaintedCanvas :subject="room" :paint="(canvas) => view.drawRoomPicture(canvas, room)" :scale="2" /></span>
            <span class="second">{{ vocation }}</span><span class="name">{{ name }}</span><span class="about">{{ about }}</span>
            <span>Débloque : <b>{{ unlocks }}</b>.</span><span><FineText :text="effect" /></span><span class="second already">{{ already }}</span>
          </button>
        </div>
        <footer>
          <button class="button outlined" data-test="policy-later" @click="close">Plus tard</button>
          <button class="button major medium" data-test="policy-confirm" :disabled="!picked" @click="confirm"><FineText :text="pickedName ? `Choisir « ${pickedName} »` : 'Choisis une carte'" /></button>
        </footer>
      </div>
    </section>
  </div>
</template>

<style scoped>
.veil { position: absolute; inset: 0 0 0 var(--column); z-index: 4; display: grid; place-items: center; background: #0c0603a6; }
.frame { width: min(1120px, calc(100% - 32px)); max-height: calc(100% - 32px); padding: 8px; border-radius: 7px; }
.leather { padding: 26px 34px 30px; border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, inset 0 3px 7px #0008; }
h1 { font: 400 42px/1.05 var(--title); }
.rule { margin: 10px 0 22px; max-width: 860px; font-size: var(--t-strong); }
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
.card { display: grid; grid-template-rows: auto auto auto auto auto minmax(44px, auto) 1fr; padding: 8px 8px 16px; line-height: 1.35; }
.card > :not(.window) { margin-left: 10px; margin-right: 10px; }
.window { height: 116px; margin-bottom: 14px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #1a120c; }
.name { font: 400 31px/1.1 var(--title); margin-top: 2px; }
.card > .about { margin: 8px 10px 12px; min-height: 46px; font-size: var(--t-strong); }
.card > .already { align-self: end; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--paper-line); }
.card:hover { translate: 0 -3px; }
.card[aria-pressed='true'] { box-shadow: 0 0 0 3.5px var(--lamp), 0 0 0 5px #14060d, 0 14px 26px #000b, 0 0 34px #ffc77a4d; }
footer { display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px; }
footer .button { padding: 0 24px; }
.compact .leather { padding: 18px 24px 22px; }
.compact h1 { font-size: 34px; }
.compact .rule { margin: 8px 0 16px; font-size: 16px; }
</style>
