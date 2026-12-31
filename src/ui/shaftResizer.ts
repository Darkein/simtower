import { shallowRef } from 'vue'
import { HALL_LEVEL_STEP, SHAFTS } from '../data/catalog.ts'
import { ERROR_TEXTS, HALL_FLOOR_RULE, PULL_TEXTS, SHAFT_SHORTEST_RULE, groundLimitText, shaftLimitRule } from '../data/texts.ts'
import type { Game } from '../game.ts'
import { CELL_PX, LEVEL_PX } from '../render/atlas/types.ts'
import type { Camera } from '../render/camera.ts'
import type { Ghost } from '../render/towerView.ts'
import type { HoveredShaft, PulledShaft, ScreenRect, ShaftEnd } from '../render/viewApi.ts'
import type { ResizeCommand } from '../sim/commands.ts'
import type { BuildingView, ShaftView } from '../worker/protocol.ts'
import { isSameOutline } from '../sim/outlines.ts'
import { refusalAt } from './building.ts'
import { highestFloorIn } from './ground.ts'

/** Side of the square that grabs an end, in CSS pixels. A shaft wider than that is grabbed on its whole width. */
export const END_SIZE = { mouse: 14, touch: 44 }

/** The machinery drawn above a lift, in art pixels: the eye takes it for the top. */
const MACHINERY_PX = 48

/** What a press on an end of a shaft holds. */
export interface GrabbedEnd {
  shaft: number
  end: ShaftEnd
  /** From the pointer to the end itself. */
  offset: number
}

/** Where to grab each end. A shaft that looks shorter than the handles pushes them apart. */
export function endPoints({ x, y, width, height }: ScreenRect, size: number): Record<ShaftEnd, { x: number; y: number }> {
  const spread = Math.max(0, (size - height) / 2)
  return { top: { x: x + width / 2, y: y - spread }, bottom: { x: x + width / 2, y: y + height + spread } }
}

/** Pulls the ends of the lifts already built. PointerControls says when. */
export class ShaftResizer {
  readonly hovered = shallowRef<HoveredShaft>()
  readonly pulled = shallowRef<PulledShaft>()
  private readonly game: Game
  private readonly camera: Camera
  private readonly showGhost: (ghost: Ghost | undefined) => void
  private quoteNumber = 0
  /** The last question about what is pulled. */
  private asked: Promise<unknown> = Promise.resolve()
  /** What was released, one after the other. */
  private orders: Promise<void> = Promise.resolve()
  /** Until its answer, a lift is where it was released. */
  private readonly ordered = new Map<number, PulledShaft[]>()

  constructor(game: Game, camera: Camera, showGhost: (ghost: Ghost | undefined) => void) {
    this.game = game
    this.camera = camera
    this.showGhost = showGhost
  }

  /** The end under a point. A mouse reaches every lift; a finger only the chosen one, whose handles are large. */
  endAt(x: number, y: number, input: keyof typeof END_SIZE): GrabbedEnd | undefined {
    const view = this.game.building.value
    if (!view || this.game.ui.tool) return undefined
    const { selected } = this.game.ui
    const shafts = input === 'mouse' ? view.shafts : view.shafts.filter(({ id }) => selected?.kind === 'shaft' && selected.id === id)
    const size = END_SIZE[input]
    let nearest: { grabbed: GrabbedEnd; distance: number } | undefined
    for (const shaft of shafts.map((built) => this.asOrdered(built, view))) {
      const rect = this.rectOf(shaft, view)
      const isInside = x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height
      const points = endPoints(rect, size)
      for (const end of ['top', 'bottom'] as const) {
        const [across, upright] = [Math.abs(x - points[end].x), Math.abs(y - points[end].y)]
        // Where two lifts meet, each of them keeps the whole size on its own side.
        const reach = isInside ? size : size / 2
        const isOnMachinery = end === 'top' && input === 'mouse' && y < rect.y && y > rect.y - MACHINERY_PX * this.camera.zoom && hasMachinery(shaft, view)
        if (across > Math.max(size, rect.width) / 2 || (upright > reach && !isOnMachinery)) continue
        // Two lifts may touch by their ends: the one under the pointer wins.
        const distance = across + upright + (isInside ? 0 : size * 2)
        const offset = (end === 'top' ? rect.y : rect.y + rect.height) - y
        if (!nearest || distance < nearest.distance) nearest = { grabbed: { shaft: shaft.id, end, offset }, distance }
      }
    }
    return nearest?.grabbed
  }

  hover(shaft: number | undefined, end?: ShaftEnd): void {
    const { hovered } = this
    if (hovered.value?.shaft === shaft && hovered.value?.end === end) return
    hovered.value = shaft === undefined ? undefined : { shaft, end }
  }

  /** The end follows the pointer, as far as it may go. */
  pull({ shaft: id, end, offset }: GrabbedEnd, y: number): void {
    const view = this.game.building.value
    const built = view?.shafts.find((other) => other.id === id)
    if (!view || !built) return this.clear()
    const shaft = this.asOrdered(built, view)
    const line = Math.round(view.size.floors - (this.camera.y + (y + offset) / this.camera.zoom) / LEVEL_PX)
    const { basements } = view.size
    const { floor, limit } = findEnd(shaft, end, end === 'top' ? line - 1 : line, view)
    const [bottom, top] = [shaft.bottom - basements, shaft.top - basements]
    const next = { bottom: end === 'bottom' ? floor : bottom, top: end === 'top' ? floor : top }
    const before = this.pulled.value
    if (before && before.bottom === next.bottom && before.top === next.top) {
      if (before.limit !== limit) this.pulled.value = { ...before, limit }
      return
    }
    const isChanged = next.bottom !== bottom || next.top !== top
    const isWithoutHall = shaft.kind === 'express' && !view.rooms.some((room) => room.type === 'hall' && room.level === floor + basements && isSameOutline(view, room.x, shaft.x))
    const pulled: PulledShaft = { shaft: id, end, ...next, isChanged, isWithoutHall, limit, cost: before?.cost ?? 0, cutOffRooms: 0, error: undefined }
    this.show(pulled, shaft, view)
    if (isChanged) void this.quote(pulled, shaft, view)
    else this.quoteNumber++
  }

  private async quote(pulled: PulledShaft, shaft: ShaftView, view: BuildingView): Promise<void> {
    const number = ++this.quoteNumber
    // One question at a time, the last one: a long pull would leave a queue of them in front of the order.
    await this.asked
    if (number !== this.quoteNumber) return
    const asked = this.game.quote({ type: 'resizeShaft', shaft: pulled.shaft, bottom: pulled.bottom, top: pulled.top })
    this.asked = asked
    const { cost, error, cutOffRooms, basementCellsLeft, cellsLeft } = await asked
    if (number === this.quoteNumber) this.show({ ...pulled, limit: this.pulled.value?.limit, cost, error, cutOffRooms, basementCellsLeft, cellsLeft }, shaft, view)
  }

  private show(pulled: PulledShaft, shaft: ShaftView, { size }: BuildingView): void {
    this.pulled.value = pulled
    const [bottom, top] = [shaft.bottom - size.basements, shaft.top - size.basements]
    const removed = pulled.top < top ? { bottomFloor: pulled.top + 1, topFloor: top } : pulled.bottom > bottom ? { bottomFloor: bottom, topFloor: pulled.bottom - 1 } : undefined
    this.showGhost({ x: shaft.x, width: SHAFTS[shaft.kind].width, bottomFloor: pulled.bottom, topFloor: pulled.top, isAllowed: !pulled.error, removed })
  }

  /** From here nothing takes the order back: neither another press, nor another tool, however late the simulation answers. */
  drop(): Promise<void> {
    const { value: pulled } = this.pulled
    this.quoteNumber++
    if (!pulled?.isChanged) {
      if (pulled?.limit) this.game.toast(pulled.limit, true)
      this.clear()
      return Promise.resolve()
    }
    const { shaft } = pulled
    this.ordered.set(shaft, [...(this.ordered.get(shaft) ?? []), pulled])
    this.orders = this.orders.then(() => this.settle(pulled)).finally(() => {
      const others = this.ordered.get(shaft)!.filter((other) => other !== pulled)
      if (others.length > 0) this.ordered.set(shaft, others)
      else this.ordered.delete(shaft)
    })
    return this.orders
  }

  /** Cutting off rooms has to be confirmed. The number shown may not be here yet after a quick move. */
  private async settle(pulled: PulledShaft): Promise<void> {
    const { cost, error, cutOffRooms } = await this.game.quote(this.orderOf(pulled))
    if (cutOffRooms === 0 || error) await this.apply(pulled)
    else if (this.pulled.value === pulled) this.pulled.value = { ...pulled, cost, error, cutOffRooms, limit: undefined, isConfirming: true }
    // The player is already busy with something else.
    else this.game.toast(PULL_TEXTS.unconfirmed(cutOffRooms), true)
  }

  async answer(isAccepted: boolean): Promise<void> {
    const { value: pulled } = this.pulled
    if (!pulled?.isConfirming || !isAccepted) return this.clear()
    const accepted = { ...pulled, isConfirming: false }
    this.pulled.value = accepted
    await this.apply(accepted)
  }

  /** A refusal is told by the game, as for any other order. */
  private async apply(pulled: PulledShaft): Promise<void> {
    await this.game.command(this.orderOf(pulled))
    if (this.pulled.value === pulled) this.clear()
  }

  /** Only the end that was pulled: the other one may have moved since. */
  private orderOf({ shaft: id, end, bottom, top }: PulledShaft): ResizeCommand {
    const { shafts = [], size } = this.game.building.value ?? {}
    const built = shafts.find((other) => other.id === id)
    const other = (level: number | undefined, floor: number) => (level === undefined ? floor : level - size!.basements)
    return { type: 'resizeShaft', shaft: id, bottom: end === 'bottom' ? bottom : other(built?.bottom, bottom), top: end === 'top' ? top : other(built?.top, top) }
  }

  private asOrdered(shaft: ShaftView, { size }: BuildingView): ShaftView {
    return (this.ordered.get(shaft.id) ?? []).reduce((known, pulled) => ({ ...known, [pulled.end]: pulled[pulled.end] + size.basements }), shaft)
  }

  /** The tower has changed: what is pulled, or waits for an answer, stays drawn. */
  refresh(): void {
    const { value: pulled } = this.pulled
    const view = this.game.building.value
    const shaft = view?.shafts.find(({ id }) => id === pulled?.shaft)
    if (pulled && view && shaft) this.show(pulled, shaft, view)
    else this.clear()
  }

  /** The player goes on to something else. The question may have come just before, under a press already on its way: nothing is given up in silence. */
  leave(): void {
    const { value: pulled } = this.pulled
    if (pulled?.isConfirming) this.game.toast(PULL_TEXTS.unconfirmed(pulled.cutOffRooms), true)
    this.clear()
  }

  /** The browser has taken the gesture away. */
  interrupt(): void {
    if (this.pulled.value?.isChanged) this.game.toast(PULL_TEXTS.interrupted, true)
    this.clear()
  }

  clear(): void {
    this.quoteNumber++
    if (!this.pulled.value) return
    this.pulled.value = undefined
    this.showGhost(undefined)
  }

  private rectOf({ kind, x, bottom, top }: ShaftView, { size }: BuildingView): ScreenRect {
    const topLevel = size.floors + size.basements - 1
    const { zoom } = this.camera
    return {
      ...this.camera.screenOf(x * CELL_PX, (topLevel - top) * LEVEL_PX),
      width: SHAFTS[kind].width * CELL_PX * zoom, height: (top - bottom + 1) * LEVEL_PX * zoom,
    }
  }
}

/** Nothing is built right above. */
const hasMachinery = ({ x, top }: ShaftView, view: BuildingView) => view.spans[top + 1]?.every(({ start }) => !isSameOutline(view, start, x))

/** The floor nearest to the one asked for that an end may reach, and what stops it before. */
export function findEnd(shaft: ShaftView, end: ShaftEnd, asked: number, view: BuildingView): { floor: number; limit?: string } {
  const current = shaft[end] - view.size.basements
  const isExpress = shaft.kind === 'express'
  const goal = isExpress ? nearestStop(asked, current) : asked
  if (goal === current && asked !== current) return { floor: current, limit: HALL_FLOOR_RULE }
  const step = Math.sign(goal - current)
  let floor = current
  for (let next = current + step; step !== 0 && next !== goal + step; next += step) {
    const limit = limitAt(shaft, end, next, view)
    if (limit) return { floor, limit }
    if (!isExpress || next % HALL_LEVEL_STEP === 0) floor = next
  }
  return { floor }
}

/** An express lift goes from one possible hall to the next, or stays where it is. */
function nearestStop(asked: number, current: number): number {
  const stop = Math.round(asked / HALL_LEVEL_STEP) * HALL_LEVEL_STEP
  return Math.abs(asked - current) <= Math.abs(asked - stop) ? current : stop
}

function limitAt(shaft: ShaftView, end: ShaftEnd, floor: number, view: BuildingView): string | undefined {
  const { basements, floors } = view.size
  const { width, maxSpan } = SHAFTS[shaft.kind]
  const level = floor + basements
  const span = end === 'top' ? level - shaft.bottom : shaft.top - level
  if (floor >= floors || floor < -basements) return ERROR_TEXTS['out-of-bounds']
  const refusal = refusalAt(view, shaft.x, width, floor, floor)
  if (refusal === 'outside-walls') return ERROR_TEXTS[refusal]
  const highest = highestFloorIn(view)
  if (floor > highest) return groundLimitText(highest)
  if (shaft.kind === 'express' && floor < 0) return HALL_FLOOR_RULE
  if (span < 1) return SHAFT_SHORTEST_RULE
  if (span > maxSpan) return shaftLimitRule(shaft.kind)
  const isOwn = level >= shaft.bottom && level <= shaft.top
  return isOwn || !refusal ? undefined : ERROR_TEXTS[refusal]
}
