import { computed, ref, watch } from 'vue'
import { PLACES } from '../data/places.ts'
import { groundLimitText, holdsTowerText } from '../data/texts.ts'
import type { Target } from '../sim/commands.ts'
import { carriedFloor } from '../sim/foundations.ts'
import { topFloorAt } from '../sim/outlines.ts'
import type { BuildingView, GroundView } from '../worker/protocol.ts'
import { useBuildItems } from './building.ts'
import { useStatus, useUi } from './context.ts'

/** The highest floor that the ground carries, with the foundations of this very view: it follows a construction at once. */
export const highestFloorIn = (view: Pick<BuildingView, 'place' | 'size' | 'rooms' | 'outlines'>, x?: number): number =>
  carriedFloor(PLACES[view.place], x === undefined ? view.size.floors - 1 : topFloorAt(view, x), view.rooms.filter(({ type }) => type === 'foundation').length)

/** Why a foundation cannot be demolished. */
export function holdingText({ kind, id }: Target, { rooms }: BuildingView, ground: GroundView | undefined): string | undefined {
  const isHolding = ground?.needsEveryFoundation && kind === 'room' && rooms.some((room) => room.id === id && room.type === 'foundation')
  return isHolding ? holdsTowerText(ground.highestFloorWithoutOne) : undefined
}

/** Something was asked too high: a button builds what is missing. With a mouse, it stays there while the pointer comes to it. */
export function useFoundationOffer() {
  const { game, view } = useUi()
  const status = useStatus()
  const { families, offer } = useBuildItems()
  const isRefused = computed(() => game.ui.quoted?.error === 'needs-foundation')
  const wasRefused = ref(false)
  watch(isRefused, (now) => now && (wasRefused.value = true), { immediate: true })
  watch([() => game.ui.tool, () => status.value.ground?.highestFloor], () => (wasRefused.value = false))
  return computed(() => {
    const { ground } = status.value
    if (!ground || !game.ui.tool || !(view.input.value === 'touch' ? isRefused.value : wasRefused.value)) return undefined
    const price = families.value.flatMap(({ items }) => items).find(({ id }) => id === 'foundation')?.price
    return { text: groundLimitText(ground.highestFloor), price, build: () => offer(['foundation']) }
  })
}
