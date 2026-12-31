import { computed } from 'vue'
import { FIGURES } from '../data/figures.ts'
import { PLACES, PLACE_IDS } from '../data/places.ts'
import { FIGURE_TEXTS, POLICY_TEXTS, PROJECT_ENDINGS, ROOM_TEXTS, formatCount, formatMoney, formatRating, newPlacesText } from '../data/texts.ts'
import { dayOf } from '../sim/time.ts'
import { settings } from '../storage/settings.ts'
import { isPreview } from '../storage/storageName.ts'
import { useStatus, useUi } from './context.ts'

/** The day the great project opens. */
export function useOpening() {
  const { game } = useUi()
  const status = useStatus()
  return {
    room: computed(() => status.value.project?.room),
    title: computed(() => status.value.project && `${ROOM_TEXTS[status.value.project.room].name} : inauguration !`),
    ending: computed(() => status.value.vocation && PROJECT_ENDINGS[status.value.vocation]),
    facts: computed(() => {
      const { tick, population, reputation, money } = status.value
      return [
        { value: String(dayOf(tick)), label: 'Jours' },
        { value: formatCount(population), label: 'Personnes' },
        { value: formatRating(reputation), label: 'Réputation sur 5' },
        { value: formatMoney(money), label: 'Trésorerie' },
      ]
    }),
    policies: computed(() => status.value.policies.map((policy) => POLICY_TEXTS[policy].name).join(', ')),
    storyCount: computed(() => `${status.value.bonuses.length} sur ${FIGURES.length}`),
    stories: computed(() => status.value.bonuses.map((name) => FIGURE_TEXTS[name].name).join(' ; ')),
    /** Those that this tower opens. In the preview, they are all open already. */
    newPlaces: computed(() => {
      const places = PLACE_IDS.filter((id) => PLACES[id].opensAfter > 0 && PLACES[id].opensAfter === settings.finishedTowers)
      return places.length > 0 && !isPreview ? newPlacesText(places) : undefined
    }),
    keepPlaying: () => (game.ui.dialog = undefined),
    buildAnother: () => game.showTitle(),
  }
}
