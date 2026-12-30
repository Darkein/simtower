import { ref, shallowRef } from 'vue'
import { HALL_LEVEL_STEP, ROOMS, SHAFTS, STAIRS, roomSpec, type RoomType } from '../data/catalog.ts'
import { ABOVE_RULE, BASEMENT_RULE, DEMOLISH_TEXTS, ERROR_TEXTS, GROUND_RULE, HALL_FLOOR_RULE, floorName, formatMoney, groundLimitText, shaftLimitRule } from '../data/texts.ts'
import type { Game } from '../game.ts'
import { CELL_PX, LEVEL_PX } from '../render/atlas/types.ts'
import type { Camera } from '../render/camera.ts'
import type { Ghost } from '../render/towerView.ts'
import type { Placement } from '../render/viewApi.ts'
import { heightOf, isStaffRoom } from '../sim/building.ts'
import type { BuildCommand, CommandError, Target } from '../sim/commands.ts'
import { zoneAt } from '../sim/outlines.ts'
import { NEW_SHAFT_CARS, alignFlight, alignRoom, isAreaFree, isFlightPlaceFree, isRoomPlaceFree, placeName } from './building.ts'
import { highestFloorIn, holdingText } from './ground.ts'
import { hasTwinBeside } from './links.ts'
import { cutOffWarning, isFlightUseful, isPlaceReached, legsFromGround } from './reach.ts'
import { ShaftResizer, type GrabbedEnd } from './shaftResizer.ts'

const CLICK_TOLERANCE_PX = 5
const TAP_TOLERANCE_PX = 10
/** A finger that stays longer means nothing. */
const LONGEST_TAP_MS = 500
/** A finger may grab the ghost, or the end of a shaft, from this far. */
const GRAB_PX = 28
const NEW_SHAFT_FLOORS = 3
const SNAP_OFFSETS = [0, -1, 1, -2, 2]
const SEARCH_REACH = { cells: 14, floors: 8 }
/** An elevator is of little use away from a hall: it rather goes to the side than up. */
const SHAFT_FLOOR_WEIGHT = 15
/** Two cells aside are better than a gap where nothing fits. */
const LOST_GAP_WEIGHT = 3
const NARROWEST_ROOM = Math.min(...Object.values(ROOMS).map(({ width }) => width))
/** More than any distance searched: a floor that nobody can reach only comes last. */
const OUT_OF_REACH_WEIGHT = 1000
const KEY_MOVE_PX_PER_MS = 0.85
/** Pulling something this near the edge of the free area asks for what is beyond. */
const EDGE_PX = 40
const EDGE_MOVE_PX_PER_MS = 0.4
const WHEEL_STEP = 1.35
const PINCH_WHEEL_SPEED = 0.012
/** On screen, a floor lower than this is too thin to aim at a room. */
const AIMED_FLOOR_PX = 20

type Cell = { x: number; floor: number }
type Point = { x: number; y: number }
type Grip = 'whole' | 'top' | 'bottom'

interface Press extends Point {
  cell: Cell
  button: number
  time: number
  hasMoved: boolean
  /** Where the pointer is now. */
  at: Point
  /** The finger moves the ghost: by its middle, or by one end of a shaft. */
  grip?: Grip
  /** Pulls the end of a lift already built. */
  grabbed?: GrabbedEnd
}

/** Mouse, trackpad, fingers and keyboard on the tower: moving around, selecting, building. */
export class PointerControls {
  /** Under the mouse, or waiting for a confirmation on a touch screen. */
  ghost: Ghost | undefined
  readonly input = ref<'mouse' | 'touch'>(matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse')
  readonly placement = shallowRef<Placement>()
  readonly resizer: ShaftResizer
  private readonly game: Game
  private readonly camera: Camera
  private readonly canvas: HTMLCanvasElement
  private pressed: Press | undefined
  private readonly fingers = new Map<number, Point>()
  private quoteNumber = 0
  private quotedCommand = ''
  /** What the simulation last answered about the ghost. */
  private lastQuote: { cost: number; error?: CommandError } | undefined
  /** Clicked once with the demolition tool: a second click demolishes it. */
  private condemned: Target | undefined
  /** The sheet that opens after a press moves the view: a second press at the same place still means the same cell. */
  private lastChoice: (Point & { cell: Cell; target: Target }) | undefined
  private readonly heldKeys = new Set<string>()

  constructor(game: Game, camera: Camera, canvas: HTMLCanvasElement) {
    this.game = game
    this.camera = camera
    this.canvas = canvas
    this.resizer = new ShaftResizer(game, camera, (ghost) => (this.ghost = ghost))
    canvas.style.touchAction = 'none'
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId)
      if (event.pointerType === 'touch') this.touchDown(event)
      else this.mouseDown(event)
    })
    canvas.addEventListener('pointermove', (event) => (event.pointerType === 'touch' ? this.touchMove(event) : this.mouseMove(event)))
    canvas.addEventListener('pointerup', (event) => void (event.pointerType === 'touch' ? this.touchUp(event) : this.mouseUp(event)))
    canvas.addEventListener('pointercancel', (event) => {
      this.fingers.delete(event.pointerId)
      this.pressed = undefined
      this.resizer.clear()
      this.camera.hold(false)
    })
    canvas.addEventListener('pointerleave', ({ pointerType }) => {
      if (pointerType === 'touch') return
      this.resizer.hover(undefined)
      if (!this.placement.value && !this.resizer.pulled.value) this.clearGhost()
    })
    canvas.addEventListener('contextmenu', (event) => event.preventDefault())
    // The click that follows a tap would press the arrow, or the sheet, that has just come under the finger.
    canvas.addEventListener('touchend', (event) => event.cancelable && event.preventDefault())
    canvas.addEventListener('wheel', (event) => this.wheel(event), { passive: false })
    // Safari zooms the page with two fingers in spite of touch-action.
    document.addEventListener('gesturestart', (event) => event.preventDefault())
    window.addEventListener('keydown', (event) => this.pressKey(event))
    window.addEventListener('keyup', ({ code }) => this.heldKeys.delete(code))
    window.addEventListener('blur', () => this.heldKeys.clear())
    // A button may move the view.
    window.addEventListener('pointerdown', ({ target }) => target !== canvas && (this.lastChoice = undefined), { capture: true })
  }

  /** To call at every frame, for the keys and the edges that move the view. */
  moveView(elapsed: number): void {
    this.moveAtEdge(elapsed)
    const isHeld = (...codes: string[]) => codes.some((code) => this.heldKeys.has(code))
    const x = Number(isHeld('ArrowRight', 'KeyD')) - Number(isHeld('ArrowLeft', 'KeyA'))
    const y = Number(isHeld('ArrowDown', 'KeyS')) - Number(isHeld('ArrowUp', 'KeyW'))
    const distance = (KEY_MOVE_PX_PER_MS * elapsed) / this.camera.zoom
    if (x || y) this.camera.moveBy(x * distance, y * distance)
  }

  /** The view goes on while something is pulled against the edge. What was grabbed there already waits for a move towards it. */
  private moveAtEdge(elapsed: number): void {
    const { pressed, camera } = this
    if (!pressed?.hasMoved || !(pressed.grip || pressed.grabbed || this.isDrawing(pressed))) return
    const { x: left, y: top, width, height } = camera.freeArea
    const { at } = pressed
    // From 0, where the edge begins, to 1: the nearer, the faster.
    const past = (depth: number, isTowards: boolean) => (isTowards ? Math.max(0, Math.min(1, depth / EDGE_PX)) : 0)
    const x = pressed.grip !== 'whole' ? 0 : past(at.x - left - width + EDGE_PX, at.x > pressed.x) - past(left + EDGE_PX - at.x, at.x < pressed.x)
    const y = past(at.y - top - height + EDGE_PX, at.y > pressed.y) - past(top + EDGE_PX - at.y, at.y < pressed.y)
    if (x === 0 && y === 0) return
    const distance = (EDGE_MOVE_PX_PER_MS * elapsed) / camera.zoom
    camera.moveBy(x * distance, y * distance)
    this.follow(pressed)
  }

  /** What is pulled goes under the pointer. */
  private follow(pressed: Press): void {
    const { x, y } = pressed.at
    if (pressed.grabbed) this.resizer.pull(pressed.grabbed, y)
    else if (pressed.grip) this.dragGhost(pressed, this.camera.cellAt(x, y))
    else void this.preview(this.camera.cellAt(x, y), x, y)
  }

  private isDrawing({ button }: Press): boolean {
    return this.input.value === 'mouse' && this.game.ui.tool?.kind === 'shaft' && button === 0
  }

  /** A press on the end of a lift only pulls it once it goes up or down: sideways, it moves the view. */
  private startMove(pressed: Press, x: number, y: number): void {
    pressed.hasMoved = true
    this.lastChoice = undefined
    if (Math.abs(x - pressed.x) > Math.abs(y - pressed.y)) pressed.grabbed = undefined
  }

  /** To call when another tool is chosen. On a touch screen the ghost appears at once, near the middle. */
  changeTool(): void {
    this.resizer.clear()
    this.clearGhost()
    const { tool } = this.game.ui
    if (tool && tool.kind !== 'demolish' && this.input.value === 'touch') this.placeGhost()
  }

  clearGhost(): void {
    this.ghost = undefined
    this.placement.value = undefined
    this.game.ui.hint = undefined
    this.game.ui.link = undefined
    this.game.ui.quoted = undefined
    this.condemned = undefined
    this.quotedCommand = ''
    this.lastQuote = undefined
    this.quoteNumber++
  }

  /** Something was built, or taken back: what was said of the place is no longer sure. */
  refreshGhost(): void {
    const command = this.placement.value?.command
    if (command) void this.propose(command)
    else this.clearGhost()
  }

  /** Time brings money, or takes it: a ghost that stays in place may become affordable, or stop being so. */
  followMoney(money: number): void {
    const { lastQuote } = this
    if (!lastQuote || (lastQuote.error && lastQuote.error !== 'not-enough-money')) return
    const isAffordable = lastQuote.cost <= money
    if (isAffordable !== !lastQuote.error) this.quoteAgain()
  }

  /** Asks again what a ghost that stays in place would cost and bring. */
  quoteAgain(): void {
    const { placement, game } = this
    this.lastQuote = undefined
    const command = placement.value?.command
    if (command) void this.propose(command)
    else if (game.ui.hint) {
      const { x, y } = game.ui.hint
      this.quotedCommand = ''
      void this.preview(this.camera.cellAt(x, y), x, y)
    }
  }

  /* ---- Mouse ---- */

  private mouseDown({ offsetX: x, offsetY: y, button, timeStamp }: PointerEvent): void {
    this.input.value = 'mouse'
    this.resizer.clear()
    if (this.placement.value) this.clearGhost()
    const grabbed = button === 0 ? this.resizer.endAt(x, y, 'mouse') : undefined
    this.pressed = { x, y, at: { x, y }, cell: this.camera.cellAt(x, y), button, time: timeStamp, hasMoved: false, grabbed }
  }

  private mouseMove({ offsetX, offsetY, movementX, movementY, buttons }: PointerEvent): void {
    if (this.placement.value) {
      if (Math.abs(movementX) + Math.abs(movementY) < 2) return
      this.clearGhost()
    }
    if (buttons === 0) this.pressed = undefined
    const { pressed } = this
    if (pressed) pressed.at = { x: offsetX, y: offsetY }
    if (pressed && !pressed.hasMoved && Math.hypot(offsetX - pressed.x, offsetY - pressed.y) > CLICK_TOLERANCE_PX) this.startMove(pressed, offsetX, offsetY)
    if (!pressed) this.hoverShaft(offsetX, offsetY)
    if (pressed?.hasMoved && pressed.grabbed) {
      this.follow(pressed)
      return
    }
    if (pressed?.hasMoved && !this.isDrawing(pressed)) {
      this.camera.moveBy(-movementX / this.camera.zoom, -movementY / this.camera.zoom)
      return
    }
    void this.preview(this.camera.cellAt(offsetX, offsetY), offsetX, offsetY)
  }

  /** The cursor and the handles say that a lift can be pulled. */
  private hoverShaft(x: number, y: number): void {
    const { tool } = this.game.ui
    const grabbed = this.resizer.endAt(x, y, 'mouse')
    const target = tool ? undefined : this.targetsAt(this.camera.cellAt(x, y))[0]
    this.resizer.hover(grabbed?.shaft ?? (target?.kind === 'shaft' ? target.id : undefined), grabbed?.end)
    this.canvas.style.cursor = grabbed ? 'ns-resize' : ''
  }

  private async mouseUp({ offsetX, offsetY }: PointerEvent): Promise<void> {
    const { pressed, game } = this
    this.pressed = undefined
    if (!pressed) return
    if (pressed.grabbed && pressed.hasMoved) {
      await this.resizer.drop()
      return
    }
    const { tool } = game.ui
    const cell = this.camera.cellAt(offsetX, offsetY)
    if (pressed.button === 2 && !pressed.hasMoved) {
      game.setTool(undefined)
      this.clearGhost()
      return
    }
    if (pressed.button !== 0 || (pressed.hasMoved && tool?.kind !== 'shaft')) return
    if (!tool) {
      // The machinery above a lift, and the edge of its handles, are out of its floors.
      if (pressed.grabbed) game.select({ kind: 'shaft', id: pressed.grabbed.shaft })
      else this.choose(offsetX, offsetY)
      return
    }
    if (tool.kind === 'demolish') {
      await this.clickToDemolish(this.targetsAt(cell)[0], offsetX, offsetY)
      return
    }
    const command = this.commandAt(cell, pressed.cell)
    if (!command) return
    const error = await game.command(command)
    this.clearGhost()
    if (!error && tool.kind === 'shaft') this.selectNewestShaft()
  }

  private async clickToDemolish(target: Target | undefined, screenX: number, screenY: number): Promise<void> {
    if (target && this.holdingText(target)) {
      // Refused, and the game says why.
      await this.game.command({ type: 'demolish', target })
      return
    }
    if (target && isSameTarget(target, this.condemned)) {
      this.clearGhost()
      await this.game.command({ type: 'demolish', target })
      return
    }
    this.condemned = target
    this.showDemolition(target, screenX, screenY)
  }

  private holdingText(target: Target): string | undefined {
    return holdingText(target, this.game.building.value!, this.game.status.value?.ground)
  }

  private showDemolition(target: Target | undefined, x: number, y: number): void {
    this.ghost = target && this.ghostOf(target)
    const isConfirming = this.condemned !== undefined
    const refusal = target && this.holdingText(target)
    const warning = target && cutOffWarning(this.game.building.value!, target)
    const text = isConfirming ? [warning, 'Clique encore pour démolir.'].filter(Boolean).join(' ') : (warning ?? DEMOLISH_TEXTS.about)
    this.game.ui.hint = { text: target ? (refusal ?? text) : 'Choisis quoi démolir.', isError: refusal !== undefined, x, y, target, isConfirming }
  }

  /** Selects the room, then the stairs in front of it, and goes there when it is too small to be sure. */
  private choose(x: number, y: number): void {
    const cell = this.keptCell(x, y) ?? this.camera.cellAt(x, y)
    const target = nextOf(this.targetsAt(cell).reverse(), this.game.ui.selected)
    this.game.select(target)
    this.lastChoice = target && { x, y, cell, target }
    const { size } = this.game.building.value ?? {}
    const { farShare, zoom } = this.camera
    if (!size || (farShare === 0 && zoom * LEVEL_PX >= AIMED_FLOOR_PX)) return
    this.lastChoice = undefined
    this.camera.centerOn(cell.x, cell.floor + size.basements)
  }

  /** The cell of the last press, when stairs and a room share it and this press is at the same place on screen. */
  private keptCell(x: number, y: number): Cell | undefined {
    const { lastChoice } = this
    if (!lastChoice || !isSameTarget(lastChoice.target, this.game.ui.selected) || this.targetsAt(lastChoice.cell).length < 2) return undefined
    const tolerance = this.input.value === 'touch' ? TAP_TOLERANCE_PX : CLICK_TOLERANCE_PX
    return Math.hypot(x - lastChoice.x, y - lastChoice.y) <= tolerance ? lastChoice.cell : undefined
  }

  private selectNewestShaft(): void {
    const newest = this.game.building.value?.shafts.at(-1)
    this.game.setTool(undefined)
    // With Odette, the sheet of the very first elevator would hide what she says next.
    const { shafts = [] } = this.game.building.value ?? {}
    if (shafts.length === 1 && this.game.status.value?.guide?.isStopped === false) return
    if (newest) this.game.select({ kind: 'shaft', id: newest.id })
  }

  private async preview(cell: Cell, screenX: number, screenY: number): Promise<void> {
    const { game, pressed } = this
    if (!game.building.value) return
    if (game.ui.hint) Object.assign(game.ui.hint, { x: screenX, y: screenY })
    if (game.ui.tool?.kind === 'demolish') {
      const [target] = this.targetsAt(cell)
      if (!isSameTarget(target, this.condemned)) this.condemned = undefined
      // The warning is worked out from the whole tower: once for each thing pointed, not at each move.
      if (game.ui.hint && isSameTarget(target, game.ui.hint.target)) return
      this.showDemolition(target, screenX, screenY)
      return
    }
    const command = this.commandAt(cell, pressed?.cell)
    if (!command) return
    const key = JSON.stringify(command)
    if (key === this.quotedCommand) return
    this.quotedCommand = key
    const number = ++this.quoteNumber
    const quoted = await game.quote(command)
    if (number !== this.quoteNumber) return
    const { cost, error, cutOffRooms, link } = quoted
    this.lastQuote = { cost, error }
    const isWaitingForDrag = command.type === 'buildShaft' && command.top === command.bottom
    this.ghost = { ...shapeOf(command), isAllowed: !error || isWaitingForDrag, room: command.type === 'buildRoom' ? command.room : undefined }
    const text = isWaitingForDrag ? `${floorName(command.bottom)} : Clique, puis glisse vers le haut.` : this.sentence(command, cost, error)
    game.ui.hint = { text, isError: Boolean(error) && !isWaitingForDrag, isOutOfReach: cutOffRooms > 0, x: screenX, y: screenY }
    game.ui.link = link
    game.ui.quoted = quoted
  }

  /* ---- Fingers ---- */

  private touchDown({ pointerId, offsetX: x, offsetY: y, timeStamp }: PointerEvent): void {
    this.input.value = 'touch'
    this.resizer.clear()
    this.fingers.set(pointerId, { x, y })
    if (this.fingers.size === 1) {
      const press = { x, y, at: { x, y }, cell: this.camera.cellAt(x, y), button: 0, time: timeStamp, hasMoved: false }
      this.pressed = { ...press, grip: this.gripAt(x, y), grabbed: this.resizer.endAt(x, y, 'touch') }
      return
    }
    // A second finger: this is a pinch, never a tap nor a move of the ghost.
    if (this.pressed) Object.assign(this.pressed, { hasMoved: true, grip: undefined, grabbed: undefined })
    this.lastChoice = undefined
    this.resizer.clear()
    this.camera.hold(true)
  }

  private touchMove({ pointerId, offsetX: x, offsetY: y, timeStamp }: PointerEvent): void {
    const before = this.fingers.get(pointerId)
    if (!before) return
    const others = [...this.fingers].filter(([id]) => id !== pointerId).map(([, point]) => point)
    this.fingers.set(pointerId, { x, y })
    if (others.length > 0) {
      const [other] = others
      const distance = (point: Point) => Math.max(20, Math.hypot(point.x - other.x, point.y - other.y))
      this.camera.moveBy((before.x - x) / 2 / this.camera.zoom, (before.y - y) / 2 / this.camera.zoom)
      this.camera.zoomAt(distance({ x, y }) / distance(before), (x + other.x) / 2, (y + other.y) / 2, timeStamp)
      return
    }
    const { pressed } = this
    if (!pressed) return
    pressed.at = { x, y }
    if (!pressed.hasMoved) {
      if (Math.hypot(x - pressed.x, y - pressed.y) <= TAP_TOLERANCE_PX) return
      this.startMove(pressed, x, y)
    }
    if (pressed.grip || pressed.grabbed) this.follow(pressed)
    else this.camera.moveBy((before.x - x) / this.camera.zoom, (before.y - y) / this.camera.zoom)
  }

  private touchUp({ pointerId, offsetX, offsetY, timeStamp }: PointerEvent): void {
    this.fingers.delete(pointerId)
    if (this.fingers.size > 0) return
    this.camera.hold(false)
    const { pressed } = this
    this.pressed = undefined
    if (pressed?.grabbed && pressed.hasMoved) void this.resizer.drop()
    if (!pressed || pressed.hasMoved || timeStamp - pressed.time > LONGEST_TAP_MS) return
    const cell = this.camera.cellAt(offsetX, offsetY)
    const { tool } = this.game.ui
    if (!tool) this.choose(offsetX, offsetY)
    else if (tool.kind === 'demolish') this.markForDemolition(nextOf(this.targetsAt(cell), this.placement.value?.target))
    else if (!pressed.grip) this.placeGhost(cell.x, cell.floor, true)
  }

  private gripAt(x: number, y: number): Grip | undefined {
    const { ghost } = this
    const command = this.placement.value?.command
    if (!ghost || !command) return undefined
    const { floors } = this.game.building.value!.size
    const start = this.camera.screenOf(ghost.x * CELL_PX, (floors - 1 - ghost.topFloor) * LEVEL_PX)
    const end = this.camera.screenOf((ghost.x + ghost.width) * CELL_PX, (floors - ghost.bottomFloor) * LEVEL_PX)
    const isNear = x > start.x - GRAB_PX && x < end.x + GRAB_PX && y > start.y - GRAB_PX && y < end.y + GRAB_PX
    if (!isNear) return undefined
    if (command.type !== 'buildShaft') return 'whole'
    const reach = Math.min(GRAB_PX * 1.5, (end.y - start.y) / 3)
    if (y < start.y + reach) return 'top'
    return y > end.y - reach ? 'bottom' : 'whole'
  }

  private dragGhost(pressed: Press, cell: Cell): void {
    const cells = cell.x - pressed.cell.x
    const floors = cell.floor - pressed.cell.floor
    if (cells === 0 && floors === 0) return
    pressed.cell = cell
    if (pressed.grip === 'whole') this.nudgeGhost(cells, floors)
    else if (pressed.grip) this.stretchGhost(pressed.grip, floors)
  }

  /* ---- Placing, then confirming ---- */

  /** The view follows it, unless the finger has just shown the place. */
  placeGhost(x?: number, floor?: number, isTapped = false): void {
    const { tool } = this.game.ui
    if (!tool || tool.kind === 'demolish' || !this.game.building.value) return
    const middle = this.camera.freeArea
    const center = this.camera.cellAt(middle.x + middle.width / 2, middle.y + middle.height / 2)
    const isChosen = x !== undefined && floor !== undefined
    const command = isChosen ? this.commandAt({ x, floor }) : this.freePlaceNear({ x: center.x, floor: this.floorToSearch(center.floor) })
    if (!command) return
    if (command.type === 'buildShaft') this.fitShaft(command)
    void this.propose(command)
    if (!isTapped) this.reveal(command)
  }

  /** Never above what the ground carries, except where even its foot is too high: the quote then says so. */
  private fitShaft(command: Extract<BuildCommand, { type: 'buildShaft' }>): void {
    const building = this.game.building.value!
    const highest = highestFloorIn(building, command.x)
    if (command.bottom === highest) command.bottom--
    command.top = Math.min(command.bottom + NEW_SHAFT_FLOORS, command.bottom < highest ? highest : building.size.floors - 1)
  }

  /** Where to start: never above what the ground carries, and under the ground for what belongs there. */
  private floorToSearch(floor: number): number {
    const { tool } = this.game.ui
    const lowered = Math.min(floor, highestFloorIn(this.game.building.value!))
    if (tool?.kind === 'shaft') return hallFloorBelow(lowered)
    return tool?.kind === 'room' && roomSpec(tool.room).floors === 'basement' ? Math.min(lowered, -heightOf(tool.room)) : lowered
  }

  private reveal(command: BuildCommand): void {
    const { x, width, bottomFloor, topFloor } = shapeOf(command)
    const { floors } = this.game.building.value!.size
    this.camera.reveal({ x: x * CELL_PX, y: (floors - 1 - topFloor) * LEVEL_PX, width: width * CELL_PX, height: (topFloor - bottomFloor + 1) * LEVEL_PX })
  }

  nudgeGhost(cells: number, floors: number): void {
    const command = this.placement.value?.command
    if (!command) return
    if (command.type === 'buildShaft') void this.propose({ ...command, x: command.x + cells, bottom: command.bottom + floors, top: command.top + floors })
    else void this.propose({ ...command, x: command.x + cells, floor: command.floor + floors })
  }

  stretchGhost(end: 'top' | 'bottom', floors: number): void {
    const command = this.placement.value?.command
    if (command?.type !== 'buildShaft') return
    const bottom = end === 'bottom' ? Math.min(command.top - 1, command.bottom + floors) : command.bottom
    const top = end === 'top' ? Math.max(command.bottom + 1, command.top + floors) : command.top
    void this.propose({ ...command, bottom, top })
  }

  async confirmGhost(): Promise<boolean> {
    const placement = this.placement.value
    const { tool } = this.game.ui
    if (!placement?.canConfirm || !tool) return false
    this.placement.value = { ...placement, canConfirm: false }
    if (placement.target) {
      const error = await this.game.command({ type: 'demolish', target: placement.target })
      this.clearGhost()
      return !error
    }
    const { command } = placement
    if (!command) return false
    const error = await this.game.command(command)
    if (error) {
      this.placement.value = placement
      return false
    }
    this.clearGhost()
    if (command.type === 'buildShaft') this.selectNewestShaft()
    else this.proposeNext(command)
    return true
  }

  /** The next one goes beside the one just built, or on top of a flight, still to be confirmed. */
  private proposeNext(command: Exclude<BuildCommand, { type: 'buildShaft' }>): void {
    const view = this.game.building.value!
    const above = { ...command, floor: command.floor + 1 }
    const isStacking = command.type === 'buildStairs' && above.floor + 1 <= highestFloorIn(view) && this.isPlaceFree(above)
    const legs = legsFromGround(view, false)
    const isUseful = ({ floor }: { floor: number }) => isFlightUseful(view, legs, command.x, floor + view.size.basements)
    // The stack is as high as people climb: another flight would lead nowhere.
    if (isStacking && isUseful(command) && !isUseful(above)) return
    const { width } = shapeOf(command)
    // The middle cell of the next one, as `exactCommand` counts it: half a cell more would leave a gap beside a room of odd width.
    const next = isStacking ? above : this.freePlaceNear({ x: command.x + width + Math.floor(width / 2), floor: command.floor })
    if (!next) return
    void this.propose(next)
    this.reveal(next)
  }

  /** Shows a ghost at once, then its price once the simulation has answered. */
  private async propose(command: BuildCommand): Promise<void> {
    const { size } = this.game.building.value!
    const { width, bottomFloor, topFloor } = shapeOf(command)
    const isInside = command.x >= 0 && command.x + width <= size.width && bottomFloor >= -size.basements && topFloor < size.floors
    if (!isInside) return
    const room = command.type === 'buildRoom' ? command.room : undefined
    const number = ++this.quoteNumber
    const show = (cost: number, error: CommandError | undefined, isKnown: boolean, isOutOfReach = false) => {
      this.ghost = { ...shapeOf(command), isAllowed: !error, room }
      this.placement.value = { command, bottomFloor, topFloor, cost, error, isOutOfReach, text: this.sentence(command, cost, error), canConfirm: isKnown && !error }
    }
    const before = this.placement.value
    show(before?.cost ?? 0, before?.error, false)
    this.lastQuote = undefined
    const quoted = await this.game.quote(command)
    if (number !== this.quoteNumber) return
    const { cost, error, cutOffRooms, link } = quoted
    this.lastQuote = { cost, error }
    show(cost, error, true, cutOffRooms > 0)
    this.game.ui.link = link
    this.game.ui.quoted = quoted
  }

  private markForDemolition(target: Target | undefined): void {
    this.clearGhost()
    const ghost = target && this.ghostOf(target)
    if (!ghost || !target) return
    this.ghost = ghost
    const { bottomFloor, topFloor } = ghost
    const refusal = this.holdingText(target)
    this.placement.value = { target, bottomFloor, topFloor, cost: 0, text: refusal ?? cutOffWarning(this.game.building.value!, target) ?? DEMOLISH_TEXTS.about, canConfirm: !refusal }
  }

  /** The nearest free place that touches what is already built, on a floor where people can go if there is one. */
  private freePlaceNear({ x, floor }: Cell): BuildCommand | undefined {
    const { tool } = this.game.ui
    const view = this.game.building.value!
    const { size, slabs } = view
    const highest = highestFloorIn(view)
    // A wide room finds its place further away. Under the ground, where places are few, the last one may be at the other end.
    const isForBasement = tool?.kind === 'room' && roomSpec(tool.room).floors === 'basement'
    const farthest = isForBasement ? size.width : SEARCH_REACH.cells + (tool?.kind === 'room' ? ROOMS[tool.room].width : 0)
    const legs = legsFromGround(view, tool?.kind === 'room' && isStaffRoom(tool.room))
    const isBuilt = (level: number, left: number, width: number) => slabs[level] !== undefined && slabs[level].end > slabs[level].start && slabs[level].start <= left + width && slabs[level].end >= left
    let best: { command: BuildCommand; distance: number } | undefined
    for (let rise = -SEARCH_REACH.floors; rise <= SEARCH_REACH.floors; rise++) {
      for (let shift = -farthest; shift <= farthest; shift++) {
        const command = this.exactCommand({ x: Math.round(x) + shift, floor: floor + rise })
        if (!command) return undefined
        const { x: left, width, bottomFloor, topFloor } = shapeOf(command)
        const floorsAbove = tool?.kind === 'shaft' ? 1 : 0
        const level = bottomFloor + size.basements
        /** The floors of a room, with the ones just under and just above. */
        const beside = Array.from({ length: (command.type === 'buildRoom' ? topFloor - bottomFloor : 0) + 3 }, (_, index) => level - 1 + index)
        const isPossible =
          bottomFloor >= -size.basements && topFloor + floorsAbove <= highest && followsFloorRule(command) &&
          this.isPlaceFree(command, floorsAbove) && beside.some((other) => isBuilt(other, left, width))
        const nearness = Math.abs(shift) + Math.abs(rise) * (tool?.kind === 'shaft' ? SHAFT_FLOOR_WEIGHT : 2)
        if (!isPossible || (best && nearness >= best.distance)) continue
        const isUseless = tool?.kind === 'stairs' ? !isFlightUseful(view, legs, left, level) : command.type === 'buildRoom' && !roomSpec(command.room).isBuried && legs[zoneAt(view, left, level)] === undefined && !this.isServedByLink(command.room, left, level)
        const distance = nearness + (isUseless ? OUT_OF_REACH_WEIGHT : 0) + (this.leavesLostGap(command) ? LOST_GAP_WEIGHT : 0)
        if (!best || distance < best.distance) best = { command, distance }
      }
    }
    return best?.command ?? this.exactCommand({ x: Math.round(x), floor })
  }

  /** Beside the room there would be a gap too narrow for any other. */
  private leavesLostGap(command: BuildCommand): boolean {
    if (command.type !== 'buildRoom') return false
    const isFree = (cells: number) => this.isPlaceFree({ ...command, x: command.x + cells })
    return [-1, 1].some((side) => isFree(side) && !isFree(side * NARROWEST_ROOM))
  }

  /** The room would have a twin above or below it, and stairs between them. */
  private isServedByLink(type: RoomType, x: number, level: number): boolean {
    const view = this.game.building.value!
    return hasTwinBeside(view, type, x, level) && isPlaceReached(view, type, x, level)
  }

  /* ---- What is under a point ---- */

  /** What the tool builds when a cell is in its middle, moved a little if that finds a free place. */
  private commandAt(cell: Cell, start: Cell = cell): BuildCommand | undefined {
    const command = this.exactCommand(cell, start)
    if (!command) return undefined
    const view = this.game.building.value!
    const flight = command.type === 'buildStairs' ? alignFlight(view, command.x, command.floor) : undefined
    if (flight) return { ...command, ...flight }
    const linkedX = command.type === 'buildRoom' ? alignRoom(view, command.room, command.x, command.floor) : undefined
    return { ...command, x: linkedX ?? this.snap(command) }
  }

  private exactCommand(cell: Cell, start: Cell = cell): BuildCommand | undefined {
    const { tool } = this.game.ui
    if (tool?.kind === 'room') {
      const floors = highestFloorIn(this.game.building.value!) + 1
      // Pointed too near the highest floor, a tall room goes just under it. The same under the ground floor for one that belongs there.
      const isUnder = cell.floor < 0 && roomSpec(tool.room).floors === 'basement'
      const floor = cell.floor < floors ? Math.min(cell.floor, (isUnder ? 0 : floors) - heightOf(tool.room)) : cell.floor
      return { type: 'buildRoom', room: tool.room, x: cell.x - Math.floor(ROOMS[tool.room].width / 2), floor }
    }
    if (tool?.kind === 'stairs') return { type: 'buildStairs', x: cell.x - 1, floor: cell.floor }
    if (tool?.kind !== 'shaft') return undefined
    return { type: 'buildShaft', kind: tool.shaft, x: start.x, cars: NEW_SHAFT_CARS, bottom: Math.min(start.floor, cell.floor), top: Math.max(start.floor, cell.floor) }
  }

  /** Slides an item by a few cells when that is enough to find a free place. */
  private snap(command: BuildCommand): number {
    const offset = SNAP_OFFSETS.find((candidate) => this.isPlaceFree({ ...command, x: command.x + candidate }))
    return command.x + (offset ?? 0)
  }

  private isPlaceFree(command: BuildCommand, floorsAbove = 0): boolean {
    const view = this.game.building.value!
    if (command.type === 'buildStairs') return isFlightPlaceFree(view, command.x, command.floor)
    if (command.type === 'buildRoom') return isRoomPlaceFree(view, command.room, command.x, command.floor)
    const { x, width, bottomFloor, topFloor } = shapeOf(command)
    return isAreaFree(view, x, width, bottomFloor, topFloor + floorsAbove)
  }

  private sentence(command: BuildCommand, cost: number, error: CommandError | undefined): string {
    const place = command.type === 'buildShaft' ? `${floorName(command.bottom)} à ${floorName(command.top).toLowerCase()}` : command.type === 'buildRoom' ? placeName(command.room, command.floor) : floorName(command.floor)
    return `${place} : ${error ? explain(error, command, highestFloorIn(this.game.building.value!)) : formatMoney(cost)}`
  }

  /** What is there, from front to back: stairs may pass in front of a room. */
  private targetsAt({ x, floor }: Cell): Target[] {
    const view = this.game.building.value
    if (!view) return []
    const level = floor + view.size.basements
    const isInside = (left: number, width: number) => x >= left && x < left + width
    const flights = view.stairs.filter((other) => isInside(other.x, STAIRS.width))
    // A landing belongs to the flight that leaves from it: it is the one drawn there.
    const flight = flights.find(({ bottom }) => bottom === level) ?? flights.find(({ bottom }) => bottom === level - 1)
    const room = view.rooms.find((other) => level >= other.level && level < other.level + heightOf(other.type) && isInside(other.x, ROOMS[other.type].width))
    const shaft = view.shafts.find((other) => level >= other.bottom && level <= other.top && isInside(other.x, SHAFTS[other.kind].width))
    const target = (kind: Target['kind'], item: { id: number } | undefined): Target[] => (item ? [{ kind, id: item.id }] : [])
    return [...target('stairs', flight), ...target('room', room), ...target('shaft', shaft)]
  }

  private ghostOf({ kind, id }: Target): Ghost | undefined {
    const { rooms, shafts, stairs, size } = this.game.building.value!
    const ghost = (x: number, width: number, bottom: number, top: number): Ghost => ({
      x, width, bottomFloor: bottom - size.basements, topFloor: top - size.basements, isAllowed: false, isDemolition: true,
    })
    if (kind === 'room') {
      const { type, x, level } = rooms.find((other) => other.id === id)!
      return ghost(x, ROOMS[type].width, level, level + heightOf(type) - 1)
    }
    if (kind === 'shaft') {
      const { kind: shaftKind, x, bottom, top } = shafts.find((other) => other.id === id)!
      return ghost(x, SHAFTS[shaftKind].width, bottom, top)
    }
    const { x, bottom } = stairs.find((other) => other.id === id)!
    return ghost(x, STAIRS.width, bottom, bottom + 1)
  }

  /* ---- Wheel and keyboard ---- */

  /** A trackpad scrolls the view and pinches to zoom; a mouse wheel zooms. */
  private wheel(event: WheelEvent): void {
    event.preventDefault()
    this.lastChoice = undefined
    const { deltaX, deltaY, deltaMode, ctrlKey, offsetX, offsetY, timeStamp } = event
    const isTrackpadScroll = !ctrlKey && deltaMode === 0 && (deltaX !== 0 || Math.abs(deltaY) < 50)
    if (isTrackpadScroll) {
      this.camera.moveBy(deltaX / this.camera.zoom, deltaY / this.camera.zoom)
      return
    }
    const isPinch = ctrlKey && Math.abs(deltaY) < 50
    const factor = isPinch ? Math.exp(-deltaY * PINCH_WHEEL_SPEED) : deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP
    if (deltaY !== 0) this.camera.zoomAt(factor, offsetX, offsetY, timeStamp)
  }

  private pressKey(event: KeyboardEvent): void {
    const { game } = this
    const { target, code, ctrlKey, metaKey, altKey, shiftKey } = event
    this.lastChoice = undefined
    const isTyping = target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement
    if (event.defaultPrevented || isTyping || game.ui.dialog === 'title') return
    if (code === 'Escape') {
      if (this.resizer.pulled.value) {
        this.pressed = undefined
        this.resizer.clear()
        return
      }
      if (game.ui.dialog) game.ui.dialog = undefined
      else if (game.ui.tool) game.setTool(undefined)
      else game.select(undefined)
      this.clearGhost()
      return
    }
    if (game.ui.dialog) return
    if ((ctrlKey || metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault()
      void game.command({ type: 'undo' })
      return
    }
    if (ctrlKey || metaKey || altKey) return
    // A control reached with the keyboard keeps its own keys.
    const isOnControl = target instanceof HTMLElement && target.matches('button:focus-visible, a:focus-visible, [role]:focus-visible')
    if (isOnControl && ['Space', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) return
    if (code === 'Space') {
      event.preventDefault()
      ;(document.activeElement as HTMLElement | null)?.blur()
      if (!event.repeat) game.togglePause()
      return
    }
    if (code === 'Enter' && game.ui.tool) {
      if (this.placement.value) void this.confirmGhost()
      else this.placeGhost()
      return
    }
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[code]
    if (arrow && this.placement.value?.command) {
      event.preventDefault()
      if (shiftKey && arrow[1] !== 0) this.stretchGhost('top', arrow[1])
      else this.nudgeGhost(arrow[0], arrow[1])
      return
    }
    const speed = { Digit1: 1, Digit2: 3, Digit3: 6 }[code]
    if (speed) game.setSpeed(speed)
    else if (event.key === '+' || event.key === '=') this.camera.zoomBySteps(1)
    else if (event.key === '-') this.camera.zoomBySteps(-1)
    else if (code === 'Digit0' || code === 'Home') this.camera.fitTower()
    else this.heldKeys.add(code)
  }
}

const isSameTarget = (one: Target | undefined, two: Target | undefined) => one?.kind === two?.kind && one?.id === two?.id

/** The first one, or the one after the current one when it is among them. */
const nextOf = (targets: Target[], current: Target | undefined): Target | undefined =>
  targets[(targets.findIndex((target) => isSameTarget(target, current)) + 1) % targets.length]

function shapeOf(command: BuildCommand): Omit<Ghost, 'isAllowed'> {
  if (command.type === 'buildRoom') {
    return { x: command.x, width: ROOMS[command.room].width, bottomFloor: command.floor, topFloor: command.floor + heightOf(command.room) - 1 }
  }
  if (command.type === 'buildStairs') return { x: command.x, width: STAIRS.width, bottomFloor: command.floor, topFloor: command.floor + 1 }
  return { x: command.x, width: SHAFTS[command.kind].width, bottomFloor: command.bottom, topFloor: command.top }
}

const hallFloorBelow = (floor: number) => Math.max(0, Math.floor(floor / HALL_LEVEL_STEP) * HALL_LEVEL_STEP)

function followsFloorRule(command: BuildCommand): boolean {
  if (command.type !== 'buildRoom') return true
  const { floors } = roomSpec(command.room)
  return { any: true, ground: command.floor >= 0, above: command.floor > 0, basement: command.floor + heightOf(command.room) - 1 < 0, hall: command.floor >= 0 && command.floor % HALL_LEVEL_STEP === 0 }[floors]
}

function explain(error: CommandError, command: BuildCommand, highestFloor: number): string {
  if (error === 'needs-foundation') return groundLimitText(highestFloor)
  if (error === 'invalid-shaft' && command.type === 'buildShaft') return shaftLimitRule(command.kind)
  if (error !== 'invalid-floor' || command.type !== 'buildRoom') return ERROR_TEXTS[error]
  return { hall: HALL_FLOOR_RULE, basement: BASEMENT_RULE, above: ABOVE_RULE, ground: GROUND_RULE, any: ERROR_TEXTS[error] }[roomSpec(command.room as RoomType).floors]
}
