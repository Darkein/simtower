import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref, type ShallowRef } from 'vue'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import { isMotionReduced } from '../motion.ts'

/** Under this distance a finger only touches: the buttons of the head stay buttons. */
const SLOP_PX = 8
/** Faster than this, a finger sends the sheet to the next size in its direction. */
const FLICK_PX_PER_MS = 0.35
const SPEED_MEASURED_MS = 80
/** Pulled this far above its short size, the sheet shows all that it holds. */
const REVEAL_PX = 24
const SLIDE_MS = 220

interface SheetOptions {
  sheet: Readonly<ShallowRef<HTMLElement | null>>
  /** As tall as the sheet can be. */
  limit: Readonly<ShallowRef<HTMLElement | null>>
  hasTwoSizes: () => boolean
  isUnfolded: Ref<boolean>
  close: () => void
  onSettled: () => void
}

/** The height of a sheet follows the finger, then goes to the nearest size, or to nothing. */
export function usePulledSheet({ sheet, limit, hasTwoSizes, isUnfolded, close, onSettled }: SheetOptions) {
  const { holdInsets } = useUi()
  /** Set while a finger pulls. */
  const height = ref<number>()
  let press: { pointer: number; x: number; y: number; at: number; isInBody: boolean } | undefined
  let start = { y: 0, height: 0 }
  let trail: { y: number; at: number }[] = []
  let shortHeight = 0
  let slide: Animation | undefined
  let hasPulled = false

  const heightNow = () => sheet.value!.offsetHeight

  /** Stops where it is. A short sheet at rest tells its height: it changes with what the sheet says. */
  function stopSlide(wasShort: boolean): number {
    const current = heightNow()
    if (slide) slide.cancel()
    else if (wasShort) shortHeight = current
    slide = undefined
    return current
  }

  function slideTo(from: number, to: number, whenThere: () => void): void {
    const end = () => {
      slide = undefined
      holdInsets(false)
      whenThere()
    }
    if (from === to || isMotionReduced()) {
      end()
      return
    }
    holdInsets(true)
    const [first, last] = [from, to].map((value) => ({ height: `${value}px`, maxHeight: `${value}px` }))
    slide = sheet.value!.animate([first, last], { duration: SLIDE_MS, easing: 'cubic-bezier(.2, .8, .3, 1)', fill: to === 0 ? 'forwards' : 'none' })
    slide.onfinish = end
  }
  /** From that height to the one of its present size. */
  function settleFrom(from: number): void {
    const to = heightNow()
    if (!isUnfolded.value) shortHeight = to
    slideTo(from, to, onSettled)
  }

  /** For every finger on the sheet, even where it cannot pull: the click to come is a new one. */
  function forgetPull(): void {
    if (height.value === undefined) hasPulled = false
  }
  function pressDown(event: PointerEvent, isInBody: boolean): void {
    if (height.value !== undefined || event.button !== 0) return
    press = { pointer: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, isInBody }
  }

  function move(event: PointerEvent): void {
    if (event.pointerId !== press?.pointer) return
    const { clientX: x, clientY: y, timeStamp: at } = event
    if (height.value === undefined) {
      const [across, down] = [Math.abs(x - press.x), y - press.y]
      if (Math.max(across, Math.abs(down)) < SLOP_PX) return
      if (across > Math.abs(down) || (press.isInBody && down < 0)) {
        press = undefined
        return
      }
      sheet.value!.setPointerCapture(event.pointerId)
      start = { y, height: stopSlide(!isUnfolded.value) }
      // A quick finger may leave only one more point before it is gone.
      trail = [press]
      hasPulled = true
      holdInsets(true)
    }
    trail = [...trail.filter((point) => at - point.at < SPEED_MEASURED_MS), { y, at }]
    const [lowest, highest] = [press.isInBody ? shortHeight : 0, hasTwoSizes() ? limit.value!.offsetHeight : start.height]
    height.value = Math.max(lowest, Math.min(highest, start.height + start.y - y))
    if (hasTwoSizes()) isUnfolded.value = height.value > shortHeight + REVEAL_PX
  }

  /** Upwards, in pixels per millisecond. A finger that has stopped has no speed. */
  function speedAt(y: number, now: number): number {
    const [oldest] = trail.filter(({ at }) => now - at < SPEED_MEASURED_MS)
    return oldest && now > oldest.at ? (oldest.y - y) / (now - oldest.at) : 0
  }

  async function settle(speed: number): Promise<void> {
    const from = height.value!
    const wasInBody = press?.isInBody
    press = undefined
    const sizes = [wasInBody ? undefined : 0, hasTwoSizes() ? shortHeight : undefined, hasTwoSizes() ? limit.value!.offsetHeight : start.height].filter((size) => size !== undefined)
    const isNearer = (one: number, two: number) => (Math.abs(one - from) < Math.abs(two - from) ? one : two)
    const next = speed > FLICK_PX_PER_MS ? sizes.find((size) => size > from) : speed < -FLICK_PX_PER_MS ? sizes.findLast((size) => size < from) : undefined
    const target = next ?? sizes.reduce(isNearer)
    if (target === 0) {
      slideTo(from, 0, close)
      height.value = undefined
      return
    }
    if (hasTwoSizes()) isUnfolded.value = target !== shortHeight
    await nextTick()
    height.value = undefined
    await nextTick()
    if (sheet.value) settleFrom(from)
  }
  function release(event: PointerEvent): void {
    if (event.pointerId !== press?.pointer) return
    if (height.value === undefined) press = undefined
    else void settle(event.type === 'pointerup' ? speedAt(event.clientY, event.timeStamp) : 0)
  }

  /** The end of a pull over a button is not a click. */
  function stopClick(event: MouseEvent): void {
    if (hasPulled && event.detail > 0) event.stopPropagation()
  }

  // A button of the sheet has changed its size: the page still shows the one before.
  watch(isUnfolded, async () => {
    if (height.value !== undefined || !sheet.value) return
    const from = stopSlide(isUnfolded.value)
    await nextTick()
    if (sheet.value) settleFrom(from)
  }, { flush: 'sync' })
  // The screen turns under the finger.
  watch(() => [layout.width, layout.height], () => height.value !== undefined && void settle(0), { flush: 'post' })
  onMounted(() => (shortHeight = heightNow()))
  onBeforeUnmount(() => holdInsets(false))

  return { height, forgetPull, pressDown, move, release, stopClick }
}
