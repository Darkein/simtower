import { nextTick, onBeforeUnmount, onMounted, ref, watch, type ShallowRef } from 'vue'

/** Less than this is only the margin of a card. */
const CUT_PX = 4

/** A row of cards that scrolls sideways: the cards that are cut or out of sight are counted on each side. */
export function useRail(rail: Readonly<ShallowRef<HTMLElement | null>>, content: () => string) {
  const hidden = ref({ before: 0, after: 0 })
  function countHidden(): void {
    if (!rail.value) return
    const { left, right } = rail.value.getBoundingClientRect()
    const boxes = [...rail.value.querySelectorAll('button')].map((card) => card.getBoundingClientRect())
    hidden.value = {
      before: boxes.filter((box) => box.left + CUT_PX < left).length,
      after: boxes.filter((box) => box.right - CUT_PX > right).length,
    }
  }
  /** The counters take room from the row when they appear. */
  const observer = new ResizeObserver(countHidden)
  onMounted(() => rail.value && observer.observe(rail.value))
  onBeforeUnmount(() => observer.disconnect())
  watch(content, () => {
    rail.value?.scrollTo({ left: 0 })
    void nextTick(countHidden)
  })
  return {
    hidden,
    countHidden,
    scroll: (direction: 1 | -1) => rail.value?.scrollBy({ left: direction * rail.value.clientWidth, behavior: 'smooth' }),
  }
}
