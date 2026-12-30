import { computed, onMounted, reactive, ref, watch } from 'vue'
import { DEMANDING_GAME, PLACE_TEXTS, formatMoney, plural } from '../data/texts.ts'
import { dayOf } from '../sim/time.ts'
import { SAVE_SLOTS, listSaves, type SaveSlot, type SavedGame } from '../storage/saves.ts'
import { useUi } from './context.ts'

const SLOT_NAMES: Record<SaveSlot, string> = { auto: 'Automatique', previous: 'Partie précédente', unopened: 'Partie abîmée', slot1: 'Emplacement 1', slot2: 'Emplacement 2', slot3: 'Emplacement 3' }

export interface SaveLine {
  slot: SaveSlot
  name: string
  /** Missing when the slot is empty. */
  summary?: string
  date?: string
}

export function describeSave({ summary: { place, isDemanding, tick, star, money }, savedAt }: SavedGame): Pick<SaveLine, 'summary' | 'date'> {
  const day = `jour\u00a0${dayOf(tick) + 1}`
  return {
    summary: [place && PLACE_TEXTS[place].name, isDemanding && DEMANDING_GAME.short, day, plural(star, 'étoile'), formatMoney(money)].filter(Boolean).join(', '),
    date: new Date(savedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }),
  }
}

export function useSaves() {
  const { game } = useUi()
  const saves = reactive<{ list: Partial<Record<SaveSlot, SavedGame>> }>({ list: {} })
  const slotToOverwrite = ref<SaveSlot>()
  const slotToLoad = ref<SaveSlot>()

  const refresh = async () => {
    saves.list = await listSaves().catch(() => ({}))
  }
  onMounted(refresh)
  watch(() => game.ui.isSaveDamaged, refresh)

  return {
    lines: computed<SaveLine[]>(() => SAVE_SLOTS.filter((slot) => slot !== 'unopened' || saves.list[slot]).map((slot) => {
      const saved = saves.list[slot]
      return { slot, name: SLOT_NAMES[slot], ...(saved && describeSave(saved as SavedGame)) }
    })),
    slotToOverwrite,
    slotToLoad,
    /** Asks twice before leaving the current game, even when it is not open yet. */
    async load(slot: SaveSlot) {
      slotToOverwrite.value = undefined
      const isLeaving = game.status.value || (saves.list.auto && slot !== 'auto')
      if (isLeaving && slotToLoad.value !== slot) {
        slotToLoad.value = slot
        return
      }
      slotToLoad.value = undefined
      const saved = (await listSaves())[slot]
      if (!saved) return
      if (!(await game.load(saved))) game.toast('Cette sauvegarde est abîmée, ou vient d’une ancienne version du jeu.', true)
    },
    /** Asks twice before replacing another game. */
    async save(slot: SaveSlot) {
      slotToLoad.value = undefined
      if (saves.list[slot] && slotToOverwrite.value !== slot) {
        slotToOverwrite.value = slot
        return
      }
      await game.save(slot)
      slotToOverwrite.value = undefined
      await refresh()
    },
    async importFile(event: Event) {
      const input = event.target as HTMLInputElement
      const file = input.files?.[0]
      if (file) await game.importText(await file.text())
      input.value = ''
    },
  }
}
