import type { Ref } from 'vue'
import type { FamilyId } from '../building.ts'
import { isMotionReduced } from '../motion.ts'

/** Where the row was left, for the next time the drawer opens. */
let rowPlace: { family?: FamilyId; left: number } = { left: 0 }

/** All the families in one scroll, side by side or one under the other: the tab follows what is on screen, and leads to it. */
export function useFamilyTabs(scroller: () => HTMLElement | null | undefined, family: Ref<FamilyId>, isColumn: () => boolean) {
  /** A tab has been touched: it stays lit on the way, unless the player scrolls. */
  let isLed = false

  const startOf = (element: Element) => element.getBoundingClientRect()[isColumn() ? 'top' : 'left']
  const sections = () => [...scroller()!.querySelectorAll<HTMLElement>('[data-family]')]

  function awayOf(id: FamilyId): number {
    const section = sections().find((other) => other.dataset.family === id)
    return section ? startOf(section) - startOf(scroller()!) : 0
  }

  /** The point looked at goes from the start of the screen to its end along the way: the first and the last family have their turn, however short. */
  function follow(): void {
    const box = scroller()
    if (!box) return
    const { scrollLeft, scrollTop, scrollWidth, scrollHeight, clientWidth, clientHeight } = box
    const [scrolled, length, size] = isColumn() ? [scrollTop, scrollHeight, clientHeight] : [scrollLeft, scrollWidth, clientWidth]
    if (isLed) isLed = Math.abs(awayOf(family.value)) > 1
    else if (length > size) {
      const point = startOf(box) + (size * scrolled) / (length - size)
      const seen = sections().findLast((section) => startOf(section) <= point + 1)
      if (seen) family.value = seen.dataset.family as FamilyId
    }
    if (!isColumn()) rowPlace = { family: family.value, left: scrollLeft }
  }

  function goTo(id: FamilyId, behavior: ScrollBehavior = isMotionReduced() ? 'instant' : 'smooth'): void {
    family.value = id
    const box = scroller()
    if (!box) return
    const away = awayOf(id)
    isLed = Math.abs(away) > 1
    box.scrollTo({ ...(isColumn() ? { top: box.scrollTop + away } : { left: box.scrollLeft + away }), behavior })
  }

  /** To call when the row or the column has just appeared. */
  function restore(): void {
    const box = scroller()
    if (!box) return
    if (isColumn() || rowPlace.family !== family.value) goTo(family.value, 'instant')
    else box.scrollLeft = rowPlace.left
  }

  return { follow, goTo, restore, letGo: () => (isLed = false) }
}
