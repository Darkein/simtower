<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { FIGURES } from '../data/figures.ts'
import { PLACE_IDS, type PlaceId } from '../data/places.ts'
import { POLICIES, POLICY_ATTENDANCE_PERCENT, VOCATION_PUBLICS, type PolicyId } from '../data/policies.ts'
import {
  ESTABLISHMENT_NAMES, FIGURE_TEXTS, GAME_NAME, LEDGER_NAMES, PLACE_LOCKS, PLACE_TEXTS, POLICY_TEXTS, PROJECT_ENDINGS, PUBLIC_NAMES, ROOM_TEXTS, TAGLINE,
  VOCATION_NAMES, formatMoney, formatRating, formatSigned,
} from '../data/texts.ts'
import type { Game } from '../game.ts'
import { DAYS_PER_CYCLE, dayOf } from '../sim/time.ts'
import type { LedgerLine } from '../sim/world.ts'
import { SAVE_SLOTS, listSaves, type SaveSlot, type SavedGame } from '../storage/saves.ts'
import { settings } from '../storage/settings.ts'

const { game } = defineProps<{ game: Game }>()

const SLOT_LABELS: Record<SaveSlot, string> = { auto: 'Automatique', slot1: 'Emplacement 1', slot2: 'Emplacement 2', slot3: 'Emplacement 3' }
const status = computed(() => game.status.value)
const saves = reactive<{ list: Partial<Record<SaveSlot, SavedGame>> }>({ list: {} })
const slotToOverwrite = ref<SaveSlot>()
const isPlaceOpen = (place: PlaceId) => settings.finishedTowers >= PLACE_IDS.indexOf(place)

async function refreshSaves(): Promise<void> {
  saves.list = await listSaves().catch(() => ({}))
}
const veil = useTemplateRef('veil')
/** So that the keyboard and screen readers continue inside the dialog. */
const focusDialog = () => veil.value?.querySelector<HTMLElement>('.dialog')?.focus()

onMounted(() => {
  void refreshSaves()
  focusDialog()
})
watch(() => game.ui.dialog, () => {
  void nextTick(focusDialog)
  slotToOverwrite.value = undefined
  void refreshSaves()
})

const close = () => (game.ui.dialog = undefined)

async function load(slot: SaveSlot): Promise<void> {
  const saved = (await listSaves())[slot]
  if (!saved) return
  if (!(await game.load(saved.data, saved.checksum))) game.toast("Cette sauvegarde est abîmée, ou vient d'une ancienne version du jeu.", true)
}

async function save(slot: SaveSlot): Promise<void> {
  if (saves.list[slot] && slotToOverwrite.value !== slot) {
    slotToOverwrite.value = slot
    return
  }
  await game.save(slot)
  slotToOverwrite.value = undefined
  await refreshSaves()
}

async function importFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) await game.importText(await file.text())
  input.value = ''
}

const describeSave = ({ summary, savedAt }: SavedGame) =>
  `${summary.place ? `${PLACE_TEXTS[summary.place].name}, jour` : 'Jour'} ${dayOf(summary.tick) + 1}, ${summary.star}★, ${formatMoney(summary.money)} (${new Date(savedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })})`

const reportDays = computed(() => (status.value?.ledgers ?? []).slice(1, DAYS_PER_CYCLE + 1).reverse())
const lines = computed(() => (Object.keys(LEDGER_NAMES) as LedgerLine[]).filter((line) => reportDays.value.some((ledger) => ledger[line] !== 0)))
const totalOf = (ledger: Record<LedgerLine, number>) => Object.values(ledger).reduce((sum, value) => sum + value, 0)
/** One line per kind of room: a big tower has dozens of shops. */
const ratings = computed(() => {
  const groups = new Map<string, { rating: number; served: number }[]>()
  for (const item of status.value?.establishments ?? []) {
    const room = game.building.value?.rooms.find(({ id }) => id === item.room)
    const name = ESTABLISHMENT_NAMES[item.key] ?? (room && ROOM_TEXTS[room.type].name)
    if (name) groups.set(name, [...(groups.get(name) ?? []), item])
  }
  return [...groups]
    .map(([name, items]) => ({
      name: items.length > 1 ? `${name} (${items.length})` : name,
      average: items.reduce((sum, { rating }) => sum + rating, 0) / items.length,
      lowest: items.length > 1 ? Math.min(...items.map(({ rating }) => rating)) : undefined,
      served: items.reduce((sum, { served }) => sum + served, 0),
    }))
    .toSorted((a, b) => b.served - a.served)
})

const effectOf = (policy: PolicyId) => {
  const { vocation, unlocks } = POLICIES[policy]
  const publics = VOCATION_PUBLICS[vocation].map((audience) => PUBLIC_NAMES[audience].toLowerCase()).join(', ')
  return `Débloque : ${ROOM_TEXTS[unlocks].name.toLowerCase()}. Fréquentation +${POLICY_ATTENDANCE_PERCENT} % : ${publics}.`
}

async function choosePolicy(policy: PolicyId): Promise<void> {
  if (!(await game.command({ type: 'choosePolicy', policy }))) close()
}
</script>

<template>
  <div v-if="game.ui.dialog" ref="veil" class="veil" :class="{ title: game.ui.dialog === 'title' }" @click.self="game.ui.dialog !== 'title' && close()">
    <section v-if="game.ui.dialog === 'title'" class="dialog panel" role="dialog" aria-modal="true" tabindex="-1" aria-label="Accueil">
      <h1>{{ GAME_NAME }}</h1>
      <p>{{ TAGLINE }}</p>
      <button v-if="status" class="main" data-test="resume" @click="close()">Revenir à la partie en cours</button>
      <button v-if="saves.list.auto && !status" class="main" data-test="continue" @click="load('auto')">Continuer<span class="small">{{ describeSave(saves.list.auto) }}</span></button>
      <h2>Nouvelle partie</h2>
      <button v-for="place in PLACE_IDS" :key="place" class="main" :disabled="!isPlaceOpen(place)" :data-test="`new-${place}`" @click="game.newGame(place)">
        {{ PLACE_TEXTS[place].name }}<span class="small">{{ isPlaceOpen(place) ? PLACE_TEXTS[place].about : `🔒 ${PLACE_LOCKS[place]}` }}</span>
        <span v-if="isPlaceOpen(place)" class="small">{{ PLACE_TEXTS[place].perks.join('. ') }}.</span>
      </button>
      <label class="check"><input v-model="settings.hasTutorial" type="checkbox" /> Premiers pas avec Odette</label>
      <h2 v-if="SAVE_SLOTS.slice(1).some((slot) => saves.list[slot])">Sauvegardes</h2>
      <template v-for="slot in SAVE_SLOTS.slice(1)" :key="slot">
        <button v-if="saves.list[slot]" class="main" @click="load(slot)">{{ SLOT_LABELS[slot] }}<span class="small">{{ describeSave(saves.list[slot]!) }}</span></button>
      </template>
      <label class="file">Importer une sauvegarde…<input type="file" accept=".json,application/json" data-test="import" @change="importFile" /></label>
    </section>

    <section v-if="game.ui.dialog === 'menu'" class="dialog panel" role="dialog" aria-modal="true" tabindex="-1" aria-label="Menu">
      <h1>Menu</h1>
      <h2>Sauvegardes</h2>
      <div v-for="slot in SAVE_SLOTS" :key="slot" class="slot">
        <span><b>{{ SLOT_LABELS[slot] }}</b><br /><span class="small">{{ saves.list[slot] ? describeSave(saves.list[slot]!) : 'Vide' }}</span></span>
        <button v-if="slot !== 'auto'" :data-test="`save-${slot}`" @click="save(slot)">{{ slotToOverwrite === slot ? 'Remplacer ?' : 'Sauver' }}</button>
        <button v-if="saves.list[slot]" :data-test="`load-${slot}`" @click="load(slot)">Charger</button>
      </div>
      <div class="row">
        <button @click="game.exportFile()">Exporter en fichier</button>
        <label class="file">Importer…<input type="file" accept=".json,application/json" @change="importFile" /></label>
      </div>
      <h2>Réglages</h2>
      <label class="range">Musique <input v-model.number="settings.musicVolume" type="range" min="0" max="1" step="0.05" /></label>
      <label class="range">Effets et ambiance <input v-model.number="settings.effectsVolume" type="range" min="0" max="1" step="0.05" /></label>
      <label class="check"><input v-model="settings.reduceMotion" type="checkbox" /> Réduire les animations</label>
      <label class="check"><input v-model="settings.slowOnIncident" type="checkbox" /> Revenir en ×1 lors d'un incident</label>
      <h2>Raccourcis</h2>
      <p class="small">Espace : pause. 1, 2, 3 : vitesse. Échap : annuler. Ctrl ou Cmd + Z : défaire la dernière construction (en pause). Flèches ou ZQSD : se déplacer. Molette ou pincement : zoomer. Clic droit : lâcher l'outil.</p>
      <div class="row">
        <button @click="close()">Reprendre</button>
        <button @click="game.showTitle()">Écran d'accueil</button>
      </div>
    </section>

    <section v-if="game.ui.dialog === 'policy' && status" class="dialog panel wide" role="dialog" aria-modal="true" tabindex="-1" aria-label="Politique de la tour">
      <h1>Quelle tour veux-tu bâtir ?</h1>
      <p>Ce choix est définitif : les deux autres pièces resteront fermées dans cette partie. Deux politiques de la même colonne fixent la vocation de la tour, et son grand projet.</p>
      <div class="policies">
        <button v-for="policy in status.availablePolicies" :key="policy" :data-test="`policy-${policy}`" @click="choosePolicy(policy)">
          <span class="small">{{ VOCATION_NAMES[POLICIES[policy].vocation] }}</span><strong>{{ POLICY_TEXTS[policy].name }}</strong><span>{{ POLICY_TEXTS[policy].about }}</span><span class="small">{{ effectOf(policy) }}</span>
        </button>
      </div>
      <button @click="close()">Plus tard</button>
    </section>

    <section v-if="game.ui.dialog === 'finished' && status?.vocation && status.project" class="dialog panel wide" role="dialog" aria-modal="true" tabindex="-1" aria-label="Inauguration">
      <h1>{{ ROOM_TEXTS[status.project.room].name }} : inauguration !</h1>
      <p>{{ PROJECT_ENDINGS[status.vocation] }}</p>
      <dl>
        <dt>Durée</dt><dd>{{ dayOf(status.tick) }} jours</dd>
        <dt>Population</dt><dd>{{ status.population.toLocaleString('fr-FR') }} personnes</dd>
        <dt>Réputation</dt><dd>{{ formatRating(status.reputation) }} ★</dd>
        <dt>Trésorerie</dt><dd>{{ formatMoney(status.money) }}</dd>
        <dt>Politiques</dt><dd>{{ status.policies.map((policy) => POLICY_TEXTS[policy].name).join(', ') }}</dd>
        <dt>Histoires menées à terme</dt><dd>{{ status.bonuses.length }} sur {{ FIGURES.length }}</dd>
      </dl>
      <p v-if="status.bonuses.length > 0" class="small">{{ status.bonuses.map((name) => FIGURE_TEXTS[name].name).join(' ; ') }}.</p>
      <p v-if="settings.finishedTowers === 1"><b>Un nouveau lieu s'ouvre : {{ PLACE_TEXTS.sea.name.toLowerCase() }}.</b></p>
      <p v-if="settings.finishedTowers === 2"><b>Un nouveau lieu s'ouvre : {{ PLACE_TEXTS.mountain.name.toLowerCase() }}.</b></p>
      <div class="row">
        <button data-test="keep-playing" @click="close()">Continuer en jeu libre</button>
        <button @click="game.showTitle()">Bâtir une autre tour</button>
      </div>
    </section>

    <section v-if="game.ui.dialog === 'report' && status" class="dialog panel wide" role="dialog" aria-modal="true" tabindex="-1" aria-label="Bilan">
      <h1>Bilan des 3 derniers jours</h1>
      <p v-if="reportDays.length === 0">Le premier bilan arrive à minuit.</p>
      <table v-else>
        <thead><tr><th></th><th v-for="(_, index) in reportDays" :key="index">Jour {{ dayOf(status.tick) - reportDays.length + index + 1 }}</th></tr></thead>
        <tbody>
          <tr v-for="line in lines" :key="line"><th>{{ LEDGER_NAMES[line] }}</th><td v-for="(ledger, index) in reportDays" :key="index">{{ formatSigned(ledger[line]) }}</td></tr>
          <tr class="total"><th>Total</th><td v-for="(ledger, index) in reportDays" :key="index">{{ formatSigned(totalOf(ledger)) }}</td></tr>
        </tbody>
      </table>
      <p v-if="status.debt > 0">Dette restante : {{ formatMoney(status.debt) }} (20 % des revenus la remboursent).</p>
      <div class="columns">
        <div>
          <h2>Humeur</h2>
          <p v-for="group in status.averageMood" :key="group.public">{{ PUBLIC_NAMES[group.public] }} : {{ group.count > 0 ? `${group.mood} / 100 (${group.count} personnes)` : 'personne' }}</p>
          <p>Attente moyenne d'hier : {{ status.averageWait.toFixed(1).replace('.', ',') }} min</p>
        </div>
        <div>
          <h2>Notes</h2>
          <p v-for="{ name, average, lowest, served } in ratings" :key="name">{{ name }} : {{ formatRating(average) }} ★<template v-if="lowest !== undefined">, la plus basse {{ formatRating(lowest) }}</template>. {{ served.toLocaleString('fr-FR') }} passages</p>
        </div>
      </div>
      <button @click="close()">Fermer</button>
    </section>
  </div>
</template>

<style scoped>
.veil { position: fixed; inset: 0; display: grid; place-items: center; background: #1b172699; z-index: 5; }
.veil.title { background: none; }
.dialog { width: min(440px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow-y: auto; padding: 18px 20px; }
.dialog:focus { outline: none; }
.dialog.wide { width: min(720px, calc(100vw - 32px)); }
h1 { margin: 0 0 6px; font-size: 26px; color: var(--amber); }
.main { display: flex; flex-direction: column; width: 100%; margin: 6px 0; padding: 10px; font-size: 17px; }
.slot { display: flex; align-items: center; gap: 6px; margin: 6px 0; }
.slot > span { flex: 1; }
.row { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
.check, .range { display: flex; align-items: center; gap: 8px; margin: 6px 0; }
.range { justify-content: space-between; }
.file { display: inline-block; padding: 5px 10px; border: 2px solid var(--steel); background: var(--slate); font-weight: 600; cursor: pointer; }
.file input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.file:focus-within { outline: 3px solid var(--lemon); }
.policies { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px; margin: 10px 0; }
.policies button { display: flex; flex-direction: column; gap: 6px; padding: 12px; text-align: left; font-weight: 400; }
.policies strong { font-size: 17px; color: var(--amber); }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th { text-align: left; font-weight: 400; }
thead th, td { text-align: right; padding: 2px 6px; }
.total { border-top: 2px solid var(--steel); font-weight: 700; }
.total th { font-weight: 700; }
.columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0 20px; }
.columns p { margin: 2px 0; }
</style>
