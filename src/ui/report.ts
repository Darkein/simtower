import { computed } from 'vue'
import { ESTABLISHMENT_NAMES, LEDGER_NAMES, PUBLIC_NAMES, ROOM_TEXTS, formatCount, formatMinutes, formatMoney, formatRating, formatSigned } from '../data/texts.ts'
import { DAYS_PER_CYCLE, dayOf } from '../sim/time.ts'
import type { Ledger, LedgerLine } from '../sim/world.ts'
import { useStatus, useUi } from './context.ts'

const totalOf = (ledger: Ledger) => Object.values(ledger).reduce((sum, value) => sum + value, 0)
const amountOf = (value: number) => ({ text: formatSigned(value), isLoss: value < 0 })

export function useReport() {
  const { game } = useUi()
  const status = useStatus()
  /** Full days only, the oldest first. */
  const ledgers = computed(() => status.value.ledgers.slice(1, DAYS_PER_CYCLE + 1).reverse())
  return {
    days: computed(() => ledgers.value.map((_, index) => dayOf(status.value.tick) - ledgers.value.length + index + 1)),
    lines: computed(() =>
      (Object.keys(LEDGER_NAMES) as LedgerLine[])
        .filter((line) => ledgers.value.some((ledger) => ledger[line] !== 0))
        .map((line) => ({ name: LEDGER_NAMES[line], amounts: ledgers.value.map((ledger) => amountOf(ledger[line])) }))),
    totals: computed(() => ledgers.value.map((ledger) => amountOf(totalOf(ledger)))),
    debt: computed(() => (status.value.debt > 0 ? formatMoney(status.value.debt) : undefined)),
    moods: computed(() => status.value.averageMood.map((group) => ({ ...group, name: PUBLIC_NAMES[group.public], people: group.count === 0 ? 'personne' : `${formatCount(group.count)} ${group.count > 1 ? 'personnes' : 'personne'}` }))),
    averageWait: computed(() => formatMinutes(status.value.averageWait)),
    /** One line per kind of room: a big tower has dozens of shops. */
    ratings: computed(() => {
      const groups = new Map<string, { rating: number; served: number }[]>()
      const types = new Map(game.building.value?.rooms.map(({ id, type }) => [id, type]))
      for (const item of status.value.establishments) {
        const type = types.get(item.room)
        const isShared = item.key in ESTABLISHMENT_NAMES
        const name = isShared ? ESTABLISHMENT_NAMES[item.key] : type
        if (name) groups.set(name, [...(groups.get(name) ?? []), item])
      }
      return [...groups]
        .map(([key, items]) => {
          const type = key in ROOM_TEXTS ? ROOM_TEXTS[key as keyof typeof ROOM_TEXTS] : undefined
          const served = items.reduce((sum, item) => sum + item.served, 0)
          return {
            name: !type ? key : items.length > 1 ? `${type.plural} (${items.length})` : type.name,
            average: formatRating(items.reduce((sum, { rating }) => sum + rating, 0) / items.length),
            lowest: items.length > 1 ? formatRating(Math.min(...items.map(({ rating }) => rating))) : undefined,
            served,
          }
        })
        .toSorted((one, two) => two.served - one.served)
        .map((line) => ({ ...line, served: formatCount(line.served) }))
    }),
  }
}
