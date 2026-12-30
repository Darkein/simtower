import type { Directive } from 'vue'
import type { Insets, ScreenRect, ViewApi } from '../render/viewApi.ts'
import type { Target } from '../sim/commands.ts'

type Side = keyof Insets
export type CoverDirective = Directive<HTMLElement, Side, 'lightly'>

/** Panels open a moment after the click that asks for them: until then, the view aims again at the same place. */
const AIM_MS = 900
/** A part of the tower counts as seen from this many pixels. */
const SEEN_PX = 40
/** Room taken by the arrows around the ghost. */
const ARROWS_PX = 46
/** Height of its label, under the arrows or above them. Where that is too high, its width beside them. */
const LABEL_PX = 68
const SIDE_LABEL_PX = 140
/** With less room than this at both ends, a shaft only shows its top handle. */
const HANDLE_SEEN_PX = 15
/** A finger this near the edge asks for the floors beyond. */
const EDGE_PX = 40

/** Knows which panels hide the tower, and keeps what the player asked for out from under them. */
export function createCovers(view: ViewApi) {
  const panels = new Map<HTMLElement, { side: Side; isLight: boolean }>()
  let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  let isPlanned = false
  let isHeld = false
  let aim: { look: () => void; until: number } | undefined

  function tellView(): void {
    isPlanned = false
    insets = { top: 0, right: 0, bottom: 0, left: 0 }
    const viewInsets = { ...insets }
    for (const [panel, { side, isLight }] of panels) {
      const { top, right, bottom, left } = panel.getBoundingClientRect()
      const covered = { top: bottom, right: window.innerWidth - left, bottom: window.innerHeight - top, left: right }[side]
      insets[side] = Math.max(insets[side], Math.round(covered))
      if (!isLight) viewInsets[side] = Math.max(viewInsets[side], Math.round(covered))
    }
    view.setInsets(viewInsets)
    if (aim && performance.now() < aim.until) aim.look()
  }
  function plan(): void {
    if (isPlanned || isHeld) return
    isPlanned = true
    requestAnimationFrame(tellView)
  }
  /** While a sheet follows a finger, the tower must not move at every frame: the view hears about it once the sheet has settled. */
  function holdInsets(hold: boolean): void {
    isHeld = hold
    plan()
  }
  const observer = new ResizeObserver(plan)
  window.addEventListener('resize', plan)

  const vCover: CoverDirective = {
    mounted(panel, { value: side, modifiers }) {
      panels.set(panel, { side, isLight: modifiers.lightly === true })
      observer.observe(panel)
      plan()
    },
    updated(panel, { value: side, oldValue }) {
      if (side === oldValue) return
      panels.get(panel)!.side = side
      plan()
    },
    unmounted(panel) {
      panels.delete(panel)
      observer.unobserve(panel)
      plan()
    },
  }

  /** Moves the view now, and again if a panel opens just after. The second move may need another way to get there. */
  function lookAt(look: () => void, lookAgain = look): void {
    aim = { look: lookAgain, until: performance.now() + AIM_MS }
    look()
  }

  /** The cell in the middle of what can be seen. */
  function centerCell(): { x: number; level: number } {
    const [origin, next] = [view.screenOf(0, 0), view.screenOf(1, 1)]
    const middle = { x: (insets.left + window.innerWidth - insets.right) / 2, y: (insets.top + window.innerHeight - insets.bottom) / 2 }
    return { x: (middle.x - origin.x) / (next.x - origin.x) + 0.5, level: Math.round((middle.y - origin.y) / (next.y - origin.y)) }
  }

  const freeHeight = () => ({ top: insets.top, bottom: window.innerHeight - insets.bottom })
  const freeWidth = () => ({ left: insets.left, right: window.innerWidth - insets.right })

  const isSeen = ({ x, y, width, height }: ScreenRect) => {
    const across = Math.min(x + width, window.innerWidth - insets.right) - Math.max(x, insets.left)
    const upright = Math.min(y + height, window.innerHeight - insets.bottom) - Math.max(y, insets.top)
    return across >= Math.min(width, SEEN_PX) && upright >= Math.min(height, SEEN_PX)
  }

  /** The room just chosen must not end up behind its own sheet. */
  function keepInSight(target: Target, center: { x: number; level: number }): void {
    if (aim && performance.now() < aim.until) return
    lookAt(() => {
      const area = view.rectOf(target)
      if (area && !isSeen(area)) view.centerOn(center.x, center.level)
    })
  }

  /** While a finger pulls something against the edge of what can be seen, the view goes on, floor by floor. */
  function scrollAtEdge(y: number): void {
    const { top, bottom } = freeHeight()
    const step = y < top + EDGE_PX ? 1 : y > bottom - EDGE_PX ? -1 : 0
    const { x, level } = centerCell()
    if (step !== 0) view.centerOn(x, level + step)
  }

  /** To call after a button has moved the ghost: it stays in sight with its arrows and its label. */
  function followGhost(): void {
    const command = view.placement.value?.command
    const area = view.ghostRect()
    if (!command || !area) return
    const { top, bottom } = freeHeight()
    const roomAtEnds = (bottom - top - area.height) / 2
    const margin = roomAtEnds >= HANDLE_SEEN_PX ? Math.min(ARROWS_PX, roomAtEnds) : ARROWS_PX
    const free = { left: insets.left + ARROWS_PX, right: window.innerWidth - insets.right - ARROWS_PX, top: top + margin, bottom: bottom - margin }
    const isAcross = area.x >= free.left && area.x + area.width <= free.right
    const isUpright = area.y >= free.top - 1 && (area.y + area.height <= free.bottom + 1 || area.height > free.bottom - free.top)
    /** A shaft has its label beside it. A room has it under its arrows or above them, or beside when the screen is too low. */
    const isShaft = command.type === 'buildShaft'
    const labelHeight = Math.max(LABEL_PX, document.querySelector<HTMLElement>('.handles .note')?.offsetHeight ?? 0)
    const canHoldLabel = area.height + 2 * ARROWS_PX + labelHeight <= bottom - top
    const canHoldSideLabel = area.width + SIDE_LABEL_PX <= free.right - free.left
    const hasRoom = Math.max(area.y - top, bottom - area.y - area.height) >= ARROWS_PX + labelHeight - 1
    const hasSideRoom = Math.max(area.x - free.left, free.right - area.x - area.width) >= SIDE_LABEL_PX
    if (isAcross && isUpright && (isShaft || (canHoldLabel ? hasRoom : hasSideRoom || !canHoldSideLabel))) return
    const cell = view.screenOf(1, 1)
    const origin = view.screenOf(0, 0)
    const level = (y: number) => (y - origin.y) / (cell.y - origin.y)
    /** A label beside the ghost goes at its right. */
    const labelCells = isShaft ? 2.5 : !canHoldLabel && canHoldSideLabel ? SIDE_LABEL_PX / 2 / (cell.x - origin.x) : 0
    const labelRoom = !isShaft && canHoldLabel ? labelHeight : 0
    lookAt(() => view.centerOn(command.x + area.width / (cell.x - origin.x) / 2 + labelCells, level(area.y + (Math.min(area.height, free.bottom - free.top) + labelRoom) / 2)))
  }

  return { vCover, holdInsets, lookAt, keepInSight, centerCell, freeHeight, freeWidth, scrollAtEdge, followGhost }
}
export type Covers = ReturnType<typeof createCovers>
