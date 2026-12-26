import { reactive, ref } from 'vue'

export type LayoutKind = 'desktop' | 'phone'

const MIN_DESKTOP = { width: 1100, height: 600 }
/** Fingers need more room for the same panels. */
const MIN_TOUCH_DESKTOP = { width: 1180, height: 700 }
const ROOMY = { width: 1400, height: 960 }

/** Height of the bar at the top of a desktop. */
export const TOP_BAR = 44

/** Width of the bar and of a short sheet, side by side on a phone in landscape. */
export const LANDSCAPE = { bar: 80, sheet: 300 }

/** A sheet of a phone hides nearly all of the tower. */
export const isSheetLarge = ref(false)

const coarsePointer = matchMedia('(pointer: coarse)')

function measure() {
  const { innerWidth: width, innerHeight: height } = window
  const minimum = coarsePointer.matches ? MIN_TOUCH_DESKTOP : MIN_DESKTOP
  const kind: LayoutKind = width >= minimum.width && height >= minimum.height ? 'desktop' : 'phone'
  return {
    width,
    height,
    kind,
    /** Tighter panels, from 1280 × 720. */
    isCompact: width < ROOMY.width || height < ROOMY.height,
    /** Height of a button on a desktop: a finger needs more room than a mouse. */
    buttonHeight: coarsePointer.matches ? 44 : 36,
    isLandscape: kind === 'phone' && width > height && height < MIN_DESKTOP.height,
  }
}

/** Follows the size of the window. */
export const layout = reactive(measure())
const update = () => Object.assign(layout, measure())
window.addEventListener('resize', update)
coarsePointer.addEventListener('change', update)
