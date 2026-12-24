import { ROOMS, SHAFTS, STAIRS, roomSpec, type RoomType } from '../data/catalog.ts'
import { ABOVE_RULE, BASEMENT_RULE, DEMOLISH_TEXTS, ERROR_TEXTS, HALL_FLOOR_RULE, floorName, formatMoney } from '../data/texts.ts'
import type { Game } from '../game.ts'
import type { Camera } from '../render/camera.ts'
import type { Ghost } from '../render/towerView.ts'
import { heightOf } from '../sim/building.ts'
import type { BuildCommand, CommandError, Target } from '../sim/commands.ts'

const CLICK_TOLERANCE_PX = 5
const NEW_SHAFT_CARS = 2
const SNAP_OFFSETS = [0, -1, 1, -2, 2]
const ZOOM_PAUSE_MS = 180
const KEY_MOVE_PX = 14

type Cell = { x: number; floor: number }

/** Mouse and keyboard on the tower: moving around, selecting, building. */
export class PointerControls {
  ghost: Ghost | undefined
  private readonly game: Game
  private readonly camera: Camera
  private pressed: { x: number; y: number; cell: Cell; button: number; hasMoved: boolean } | undefined
  private lastZoom = 0
  private quoteNumber = 0
  private quotedCommand = ''
  private readonly heldKeys = new Set<string>()

  constructor(game: Game, camera: Camera, canvas: HTMLCanvasElement) {
    this.game = game
    this.camera = camera
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId)
      const { offsetX: x, offsetY: y, button } = event
      this.pressed = { x, y, cell: camera.cellAt(x, y), button, hasMoved: false }
    })
    canvas.addEventListener('pointermove', (event) => this.move(event))
    canvas.addEventListener('pointerup', (event) => void this.release(event))
    canvas.addEventListener('pointerleave', () => this.clearGhost())
    canvas.addEventListener('contextmenu', (event) => event.preventDefault())
    canvas.addEventListener('wheel', (event) => this.wheel(event), { passive: false })
    window.addEventListener('keydown', (event) => this.pressKey(event))
    window.addEventListener('keyup', ({ code }) => this.heldKeys.delete(code))
    window.addEventListener('blur', () => this.heldKeys.clear())
  }

  /** To call at every frame, for the keys that move the view. */
  moveWithKeys(): void {
    const isHeld = (...codes: string[]) => codes.some((code) => this.heldKeys.has(code))
    const x = Number(isHeld('ArrowRight', 'KeyD')) - Number(isHeld('ArrowLeft', 'KeyA'))
    const y = Number(isHeld('ArrowDown', 'KeyS')) - Number(isHeld('ArrowUp', 'KeyW'))
    if (x || y) this.camera.moveBy((x * KEY_MOVE_PX) / this.camera.zoom, (y * KEY_MOVE_PX) / this.camera.zoom)
  }

  clearGhost(): void {
    this.ghost = undefined
    this.game.ui.hint = undefined
    this.quotedCommand = ''
    this.quoteNumber++
  }

  private move(event: PointerEvent): void {
    const { offsetX, offsetY, movementX, movementY } = event
    const { pressed } = this
    if (pressed && Math.hypot(offsetX - pressed.x, offsetY - pressed.y) > CLICK_TOLERANCE_PX) pressed.hasMoved = true
    const { tool } = this.game.ui
    const isDrawing = tool?.kind === 'shaft' && pressed?.button === 0
    if (pressed?.hasMoved && !isDrawing) {
      this.camera.moveBy(-movementX / this.camera.zoom, -movementY / this.camera.zoom)
      return
    }
    void this.preview(this.camera.cellAt(offsetX, offsetY), offsetX, offsetY)
  }

  private async release({ offsetX, offsetY }: PointerEvent): Promise<void> {
    const { pressed, game } = this
    this.pressed = undefined
    if (!pressed) return
    const { tool } = game.ui
    const cell = this.camera.cellAt(offsetX, offsetY)
    if (pressed.button === 2 && !pressed.hasMoved) {
      game.setTool(undefined)
      this.clearGhost()
      return
    }
    if (pressed.button !== 0 || (pressed.hasMoved && tool?.kind !== 'shaft')) return
    if (!tool) {
      game.select(this.targetAt(cell))
      return
    }
    if (tool.kind === 'demolish') {
      const target = this.targetAt(cell)
      if (target) await game.command({ type: 'demolish', target })
      return
    }
    const error = await game.command(this.commandAt(cell, pressed.cell)!)
    this.clearGhost()
    if (error || tool.kind !== 'shaft') return
    const newest = game.building.value?.shafts.at(-1)
    game.setTool(undefined)
    if (newest) game.select({ kind: 'shaft', id: newest.id })
  }

  private commandAt(cell: Cell, start: Cell = cell): BuildCommand | undefined {
    const { tool } = this.game.ui
    if (tool?.kind === 'room') {
      const { width } = ROOMS[tool.room]
      const x = this.snap(cell.x - Math.floor(width / 2), width, cell.floor, cell.floor + heightOf(tool.room) - 1)
      return { type: 'buildRoom', room: tool.room, x, floor: cell.floor }
    }
    if (tool?.kind === 'stairs') {
      return { type: 'buildStairs', x: this.snap(cell.x - 1, STAIRS.width, cell.floor, cell.floor + 1), floor: cell.floor }
    }
    if (tool?.kind !== 'shaft') return undefined
    const bottom = Math.min(start.floor, cell.floor)
    const top = Math.max(start.floor, cell.floor)
    const x = this.snap(start.x, SHAFTS[tool.shaft].width, bottom, top)
    return { type: 'buildShaft', kind: tool.shaft, x, cars: NEW_SHAFT_CARS, bottom, top }
  }

  /** Slides an item by a few cells when that is enough to find a free place. */
  private snap(x: number, width: number, bottom: number, top: number): number {
    const offset = SNAP_OFFSETS.find((candidate) => this.isFree(x + candidate, width, bottom, top))
    return x + (offset ?? 0)
  }

  private isFree(x: number, width: number, bottomFloor: number, topFloor: number): boolean {
    const { rooms, shafts, stairs, size } = this.game.building.value!
    const [low, high] = [bottomFloor + size.basements, topFloor + size.basements]
    const isClear = (otherX: number, otherWidth: number, otherLow: number, otherHigh: number) =>
      otherX >= x + width || otherX + otherWidth <= x || otherLow > high || otherHigh < low
    return (
      x >= 0 &&
      x + width <= size.width &&
      rooms.every((room) => isClear(room.x, ROOMS[room.type].width, room.level, room.level + heightOf(room.type) - 1)) &&
      shafts.every((shaft) => isClear(shaft.x, SHAFTS[shaft.kind].width, shaft.bottom, shaft.top)) &&
      stairs.every((flight) => isClear(flight.x, STAIRS.width, flight.bottom, flight.bottom + 1))
    )
  }

  private async preview(cell: Cell, screenX: number, screenY: number): Promise<void> {
    const { game, pressed } = this
    if (game.ui.hint) Object.assign(game.ui.hint, { x: screenX, y: screenY })
    if (game.ui.tool?.kind === 'demolish') {
      const target = this.targetAt(cell)
      this.ghost = target && this.ghostOf(target)
      game.ui.hint = { text: target ? DEMOLISH_TEXTS.about : 'Choisir quoi démolir.', isError: false, x: screenX, y: screenY }
      return
    }
    const command = this.commandAt(cell, pressed?.cell)
    if (!command) return
    const key = JSON.stringify(command)
    if (key === this.quotedCommand) return
    this.quotedCommand = key
    const number = ++this.quoteNumber
    const { cost, error } = await game.quote(command)
    if (number !== this.quoteNumber) return
    const isWaitingForDrag = command.type === 'buildShaft' && command.top === command.bottom
    this.ghost = { ...shapeOf(command), isAllowed: !error || isWaitingForDrag, room: command.type === 'buildRoom' ? command.room : undefined }
    const text = isWaitingForDrag ? 'Cliquer, puis glisser vers le haut' : error ? explain(error, command) : formatMoney(cost)
    const place = command.type === 'buildShaft' ? `${floorName(command.bottom)} à ${floorName(command.top).toLowerCase()}` : floorName(command.floor)
    game.ui.hint = { text: `${place} : ${text}`, isError: Boolean(error) && !isWaitingForDrag, x: screenX, y: screenY }
  }

  private targetAt({ x, floor }: Cell): Target | undefined {
    const view = this.game.building.value
    if (!view) return undefined
    const level = floor + view.size.basements
    const isInside = (left: number, width: number) => x >= left && x < left + width
    const room = view.rooms.find((other) => level >= other.level && level < other.level + heightOf(other.type) && isInside(other.x, ROOMS[other.type].width))
    if (room) return { kind: 'room', id: room.id }
    const shaft = view.shafts.find((other) => level >= other.bottom && level <= other.top && isInside(other.x, SHAFTS[other.kind].width))
    if (shaft) return { kind: 'shaft', id: shaft.id }
    const flight = view.stairs.find((other) => level - other.bottom >= 0 && level - other.bottom <= 1 && isInside(other.x, STAIRS.width))
    return flight && { kind: 'stairs', id: flight.id }
  }

  private ghostOf({ kind, id }: Target): Ghost | undefined {
    const { rooms, shafts, stairs, size } = this.game.building.value!
    const toFloor = (level: number) => level - size.basements
    if (kind === 'room') {
      const { type, x, level } = rooms.find((other) => other.id === id)!
      return { x, width: ROOMS[type].width, bottomFloor: toFloor(level), topFloor: toFloor(level) + heightOf(type) - 1, isAllowed: false }
    }
    if (kind === 'shaft') {
      const { kind: shaftKind, x, bottom, top } = shafts.find((other) => other.id === id)!
      return { x, width: SHAFTS[shaftKind].width, bottomFloor: toFloor(bottom), topFloor: toFloor(top), isAllowed: false }
    }
    const { x, bottom } = stairs.find((other) => other.id === id)!
    return { x, width: STAIRS.width, bottomFloor: toFloor(bottom), topFloor: toFloor(bottom) + 1, isAllowed: false }
  }

  /** A trackpad scrolls the view and pinches to zoom; a mouse wheel zooms. */
  private wheel(event: WheelEvent): void {
    event.preventDefault()
    const isTrackpadScroll = !event.ctrlKey && event.deltaMode === 0 && (event.deltaX !== 0 || Math.abs(event.deltaY) < 50)
    if (isTrackpadScroll) {
      this.camera.moveBy(event.deltaX / this.camera.zoom, event.deltaY / this.camera.zoom)
      return
    }
    if (event.timeStamp - this.lastZoom < ZOOM_PAUSE_MS) return
    this.lastZoom = event.timeStamp
    this.camera.zoomBy(event.deltaY < 0 ? 1 : -1, event.offsetX, event.offsetY)
  }

  private pressKey(event: KeyboardEvent): void {
    const { game } = this
    const isTyping = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement
    if (isTyping || game.ui.dialog === 'title') return
    if (event.code === 'Escape') {
      if (game.ui.dialog) game.ui.dialog = undefined
      else if (game.ui.tool) game.setTool(undefined)
      else game.select(undefined)
      this.clearGhost()
      return
    }
    if (game.ui.dialog) return
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault()
      void game.command({ type: 'undo' })
      return
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.code === 'Space') {
      event.preventDefault()
      ;(document.activeElement as HTMLElement | null)?.blur()
      if (!event.repeat) game.togglePause()
      return
    }
    const speed = { Digit1: 1, Digit2: 3, Digit3: 6 }[event.code]
    if (speed) game.setSpeed(speed)
    else this.heldKeys.add(event.code)
  }
}

function shapeOf(command: BuildCommand): Omit<Ghost, 'isAllowed'> {
  if (command.type === 'buildRoom') {
    return { x: command.x, width: ROOMS[command.room].width, bottomFloor: command.floor, topFloor: command.floor + heightOf(command.room) - 1 }
  }
  if (command.type === 'buildStairs') return { x: command.x, width: STAIRS.width, bottomFloor: command.floor, topFloor: command.floor + 1 }
  return { x: command.x, width: SHAFTS[command.kind].width, bottomFloor: command.bottom, topFloor: command.top }
}

function explain(error: CommandError, command: BuildCommand): string {
  if (error !== 'invalid-floor' || command.type !== 'buildRoom') return ERROR_TEXTS[error]
  return { hall: HALL_FLOOR_RULE, basement: BASEMENT_RULE, above: ABOVE_RULE, any: ERROR_TEXTS[error] }[roomSpec(command.room as RoomType).floors]
}
