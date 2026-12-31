import { computed } from 'vue'
import { PLACES } from '../data/places.ts'
import { FIND_TEXTS, GIVE_FIND, KEEP_FIND, findAboutText, findNeighboursText, findSalesText, formatFloor, formatMoney, floorName } from '../data/texts.ts'
import type { FindDetail } from '../worker/protocol.ts'
import { useStatus, useUi } from './context.ts'

/** The sheet of what was under some rubble: kept until the player gives it up. */
export function useFind(detail: () => FindDetail) {
  const { game } = useUi()
  const status = useStatus()
  return {
    name: computed(() => FIND_TEXTS[detail().find].name),
    place: computed(() => floorName(detail().floor)),
    floorNumber: computed(() => formatFloor(detail().floor)),
    about: computed(() => {
      const { cells = 1, mood, salesPercent = 100 } = PLACES[status.value.place].finds!.effect
      return findAboutText(cells, mood, salesPercent - 100)
    }),
    neighbours: computed(() => findNeighboursText(detail().neighbours, detail().shops)),
    sales: computed(() => (detail().moreSalesYesterday > 0 ? findSalesText(detail().moreSalesYesterday) : undefined)),
    keepText: KEEP_FIND,
    giveText: computed(() => `${GIVE_FIND.action}, +${formatMoney(detail().gift)}`),
    keep: () => game.select(undefined),
    async give() {
      if (!(await game.command({ type: 'demolish', target: { kind: 'heap', id: detail().id } }))) game.select(undefined)
    },
  }
}
