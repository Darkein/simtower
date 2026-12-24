import { nextTick, onMounted, ref, watch, type ShallowRef } from 'vue'

/** A row of cards that scrolls sideways: the cards that do not fit are counted on each side. */
export function useRail(rail: Readonly<ShallowRef<HTMLElement | null>>, content: () => string) {
  const hidden = ref({ before: 0, after: 0 })
  function countHidden(): void {
    if (!rail.value) return
    const { left, right } = rail.value.getBoundingClientRect()
    const boxes = [...rail.value.children].map((card) => card.getBoundingClientRect())
    hidden.value = {
      before: boxes.filter((box) => box.left + box.width / 2 < left).length,
      after: boxes.filter((box) => box.right - box.width / 2 > right).length,
    }
  }
  onMounted(countHidden)
  watch(content, () => {
    rail.value?.scrollTo({ left: 0 })
    void nextTick(countHidden)
  })
  return {
    hidden,
    countHidden,
    scroll: (direction: 1 | -1) => rail.value?.scrollBy({ left: direction * rail.value.clientWidth * 0.8, behavior: 'smooth' }),
  }
}
