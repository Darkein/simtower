import { Container, Graphics, Rectangle, Texture, TilingSprite } from 'pixi.js'
import type { BuildingView } from '../../worker/protocol.ts'
import { CELL_PX, LEVEL_PX } from '../atlas/types.ts'
import type { PlacedRoom } from '../placedRooms.ts'
import type { TowerProblem } from '../problems.ts'
import type { ScreenRect } from '../viewApi.ts'
import { Layer, colorFrom } from '../layer.ts'
import { NUMBER_HEIGHT, addNumber } from './numbers.ts'
import { SIGN_COLORS, signTexture, type SignName } from './signs.ts'

const SIGN_BOX = 34
/** Size of a sign on screen, in CSS pixels, from the far view to the close-up. */
const SIGN_SIZE = { min: 24, max: 46, atZoom1: 32 }
/** Under this height on screen, a floor is too small for its own sign: signs gather and count. */
const SMALLEST_SIGNED_FLOOR = 44
const GROUP_DISTANCE = 56
const FAR_NUMBER_SCALE = 1.5
/** Room to leave around a head, in art pixels. */
const HEAD_HALF_WIDTH = 16
const ALERT_RGB = 0xdc3a1c
const ALERT = colorFrom(ALERT_RGB)
const LINE = colorFrom(0xfff0d6)
const OUTLINE = colorFrom(0x150c07)
const AVERAGE = colorFrom(0xd9a24a)
const GOOD = colorFrom(0x5fa84f)
/** The room and its people stay readable under it. */
const TINT_ALPHA = 0x80000000
const QUIET_VEIL = 0x660c0705
/** Added to the other one where the view says nothing. */
const NO_DATA_VEIL = 0x590c0705
/** A period of the slanted lines, so that tiles meet without a seam. */
const HATCH_PX = 60

interface Marks {
  problems: readonly TowerProblem[]
  /** A calm sign, without a frame. */
  repairs: readonly TowerProblem[]
  /** One per room id: 0 no data, 1 good, 2 average, 3 bad. Empty in the normal view. */
  levels: Uint8Array
  /** Every room takes the colour of its level, instead of a pattern on the average and bad ones. */
  isTinted: boolean
  rooms: readonly PlacedRoom[]
  spans: BuildingView['spans']
  /** Where they stand on the highest floor of the room. */
  peopleIn: (room: number) => number[]
  zoom: number
  /** How present the far view is, from 0 to 1. */
  farShare: number
}

/** Each problem has its own sign, on the corner of its room where it hides nobody. */
export const hasCornerSigns = (zoom: number) => zoom * LEVEL_PX >= SMALLEST_SIGNED_FLOOR

/** How long a part of the tower shines after a success. */
const GLOW_MS = 2600
const GLOW_BEATS = 3
/** Which part is meant: still clear once the view has come to it. */
const POINT = { ms: 4200, beats: 5, faint: 0.45, fadeFrom: 0.85 }

export interface GhostMark extends ScreenRect {
  kind: 'build' | 'refused' | 'demolish'
  /** The part of a lift that would go away. */
  removed?: ScreenRect
}

/** Frames, signs, views, selection and ghosts: all that the player reads on the tower. In art pixels, with lines of constant width on screen. */
export class MarksView {
  readonly container = new Container()
  /** The interface writes its own numbers beside the tower. */
  hasOwnFarLabels = false
  private readonly frames = new Layer(true)
  private readonly signs = new Layer(true)
  private readonly glow = new Graphics()
  private glowing: { area: ScreenRect; since: number; isPointing: boolean } | undefined
  private readonly choice = new Graphics()
  private readonly refusal = new TilingSprite({ texture: hatchTexture(), width: 1, height: 1 })
  /** Which corner holds the sign of each problem: it only moves when somebody stands there. */
  private readonly corners = new Map<string, number>()

  constructor() {
    this.refusal.tint = 0xdc3a1c
    this.container.addChild(this.glow, this.frames.container, this.refusal, this.choice, this.signs.container)
  }

  /** To call only when something changed: problems, view levels or zoom. */
  showProblems({ problems, repairs, levels, isTinted, rooms, spans, peopleIn, zoom, farShare }: Marks): void {
    const line = Math.min(2, Math.max(1, zoom)) / zoom
    this.frames.clear()
    this.signs.clear()
    const hasLevels = levels.length > 0
    if (hasLevels) this.showLevels(levels, isTinted, rooms, spans, line, zoom)
    else {
      const block = colorFrom(ALERT_RGB, farShare)
      for (const { area } of problems) {
        if (farShare > 0) this.frames.addRectangle(area.x, area.y, area.width, area.height, block)
        this.addFrame(area, ALERT, line)
      }
      const signed = [...problems, ...repairs]
      if (hasCornerSigns(zoom)) for (const problem of signed) this.addCornerSign(problem, peopleIn, zoom)
      else if (!this.hasOwnFarLabels) this.showGroups(signed, zoom, farShare > 0.5)
    }
    this.frames.flush()
    this.signs.flush()
  }

  private showLevels(levels: Uint8Array, isTinted: boolean, rooms: readonly PlacedRoom[], spans: BuildingView['spans'], line: number, zoom: number): void {
    const size = signSize(zoom)
    this.dimQuietParts(rooms.filter(({ id }) => levels[id] >= (isTinted ? 1 : 2)), spans)
    for (const { id, x, y, width, height } of rooms) {
      const level = levels[id]
      const inside = { x: x + line, y: y + line, width: width - line * 2, height: height - line * 2 - 6 }
      if (level === 0) this.frames.addRectangle(x, y, width, height - 6, NO_DATA_VEIL)
      if (level === 0 || (level === 1 && !isTinted)) continue
      const isBad = level === 3
      const color = isBad ? ALERT : level === 2 ? AVERAGE : GOOD
      if (isTinted) this.frames.addRectangle(inside.x, inside.y, inside.width, inside.height, (color & 0xffffff) | TINT_ALPHA)
      else this.addHatch(inside, isBad, (color & 0xffffff) | 0x73000000)
      this.addFrame(inside, color, line * 0.8)
      if (level > 1 && hasCornerSigns(zoom)) this.addSign(isBad ? 'bad' : 'average', x + size * 0.55, y + size * 0.55, isBad ? size : size * 0.85)
    }
  }

  /** Darkens everything built around the rooms that matter. */
  private dimQuietParts(loudRooms: readonly PlacedRoom[], spans: BuildingView['spans']): void {
    spans.forEach((onLevel, level) => onLevel.forEach(({ start, end }) => {
      const y = (spans.length - 1 - level) * LEVEL_PX
      let cell = start
      const veilUntil = (next: number) => next > cell && this.frames.addRectangle(cell * CELL_PX, y, (next - cell) * CELL_PX, LEVEL_PX, QUIET_VEIL)
      const here = loudRooms.filter((room) => level >= room.level && level < room.level + room.levels && room.cell >= start && room.cell < end).sort((a, b) => a.cell - b.cell)
      for (const room of here) {
        veilUntil(room.cell)
        cell = room.cell + room.cells
      }
      veilUntil(end)
    }))
  }

  private addHatch({ x, y, width, height }: ScreenRect, isBad: boolean, color: number): void {
    const { slanted, straight } = hatchPieces()
    const texture = isBad ? slanted : straight
    const wash = (color & 0xffffff) | 0x38000000
    this.frames.addRectangle(x, y, width, height, wash)
    for (let top = 0; top < height; top += HATCH_PX) {
      for (let left = 0; left < width; left += HATCH_PX) {
        const scaleX = Math.min(1, (width - left) / HATCH_PX)
        this.frames.add(texture, x + left, y + top, color, scaleX, Math.min(1, (height - top) / HATCH_PX))
      }
    }
  }

  /** Red with an ivory line around and a dark one outside, like the frames of the interface. */
  private addFrame({ x, y, width, height }: ScreenRect, color: number, line: number): void {
    const ring = (distance: number, thickness: number, ringColor: number) => {
      const [left, top, right, bottom] = [x - distance, y - distance, x + width + distance, y + height + distance]
      this.frames.addRectangle(left, top, right - left, thickness, ringColor)
      this.frames.addRectangle(left, bottom - thickness, right - left, thickness, ringColor)
      this.frames.addRectangle(left, top + thickness, thickness, bottom - top - thickness * 2, ringColor)
      this.frames.addRectangle(right - thickness, top + thickness, thickness, bottom - top - thickness * 2, ringColor)
    }
    if (color === ALERT) {
      ring(line * 3, line * 1.5, OUTLINE)
      ring(line * 1.5, line * 1.5, LINE)
    }
    ring(0, line * 3, color)
  }

  /** On a corner of the frame, where it hides nobody. */
  private addCornerSign({ key, kind, isInHand, area, target, room }: TowerProblem, peopleIn: (room: number) => number[], zoom: number): void {
    const size = signSize(zoom)
    const spread = size * 0.2
    const corners = [area.x + spread, area.x + area.width - spread, area.x + area.width / 2]
    // The area of a line in a hall is not the whole room, and starts with a number.
    const people = target?.kind !== 'room' ? [] : room ? peopleIn(target.id).map((x) => area.x + x) : [area.x]
    const isHiding = (x: number) => people.some((person) => Math.abs(person - x) < size / 2 + HEAD_HALF_WIDTH)
    const current = this.corners.get(key) ?? 0
    const corner = isHiding(corners[current]) ? Math.max(0, corners.findIndex((x) => !isHiding(x))) : current
    this.corners.set(key, corner)
    this.addSign(isInHand ? 'repair' : kind, corners[corner], area.y, size)
  }

  private addSign(name: SignName, x: number, y: number, size: number): void {
    const texture = signTexture(name)
    this.signs.add(texture, x - size / 2, y - size / 2, undefined, size / texture.width, size / texture.height)
  }

  /** From afar, neighbours with the same problem share a sign and a number: beside them, or on a slab while people can be seen. */
  private showGroups(problems: readonly TowerProblem[], zoom: number, isFar: boolean): void {
    const groups: { kind: SignName; x: number; y: number; left: number; right: number; top: number; count: number }[] = []
    for (const { kind: problemKind, isInHand, area } of problems) {
      const kind = isInHand ? 'repair' : problemKind
      const x = area.x + area.width / 2
      const y = area.y + area.height / 2
      const group = groups.find((other) => other.kind === kind && Math.hypot(other.x - x, other.y - y) * zoom < GROUP_DISTANCE)
      if (!group) groups.push({ kind, x, y, left: area.x, right: area.x + area.width, top: area.y, count: 1 })
      else {
        group.x += (x - group.x) / ++group.count
        group.y += (y - group.y) / group.count
        group.left = Math.min(group.left, area.x)
        group.right = Math.max(group.right, area.x + area.width)
        group.top = Math.min(group.top, area.y)
      }
    }
    const size = signSize(zoom)
    const scale = Math.max(1, Math.round(FAR_NUMBER_SCALE * devicePixelRatio) / devicePixelRatio) / zoom
    const placed: { x: number; y: number }[] = []
    for (const { kind, left, right, top, y: middle, count } of groups) {
      const y = isFar ? middle : top
      let x = isFar ? right + size * 0.75 : left + size * 0.2
      while (placed.some((other) => Math.abs(other.x - x) < size && Math.abs(other.y - y) < size * 0.8)) x += size * (count > 1 ? 1.6 : 1.1)
      placed.push({ x, y })
      this.addSign(kind, x, y, size)
      if (count === 1) continue
      addNumber(this.signs, `${count}`, x + size * 0.5, y - (NUMBER_HEIGHT * scale) / 2, scale)
      placed.push({ x: x + size, y })
    }
  }

  /** The chosen item and the ghost of what is about to be built or demolished. */
  showChoice(selected: ScreenRect | undefined, ghost: GhostMark | undefined, zoom: number): void {
    const line = Math.min(2, Math.max(1, zoom)) / zoom
    this.choice.clear()
    this.refusal.visible = false
    if (selected) this.drawSolidFrame(selected, SIGN_COLORS.lamp, line)
    if (!ghost) return
    if (ghost.removed) this.drawCondemned(ghost.removed, line)
    if (ghost.kind === 'build') this.drawDashedFrame(ghost, SIGN_COLORS.line, line * 2)
    if (ghost.kind === 'refused') {
      this.choice.rect(ghost.x, ghost.y, ghost.width, ghost.height).fill({ color: SIGN_COLORS.outline, alpha: 0.45 })
      this.refusal.visible = true
      this.refusal.position.set(ghost.x, ghost.y)
      this.refusal.setSize(ghost.width, ghost.height)
      this.drawSolidFrame(ghost, SIGN_COLORS.alert, line)
    }
    if (ghost.kind !== 'demolish') return
    this.drawCondemned(ghost, line)
    this.drawDashedFrame(ghost, SIGN_COLORS.lamp, line * 2.5)
  }

  private drawCondemned(area: ScreenRect, line: number): void {
    this.choice.rect(area.x, area.y, area.width, area.height).fill({ color: SIGN_COLORS.outline, alpha: 0.68 })
    this.drawCross(area, line)
  }

  startGlow(area: ScreenRect, now: number, isPointing = false): void {
    this.glowing = { area, since: now, isPointing }
  }

  isGlowing(now: number): boolean {
    return this.glowing !== undefined && now - this.glowing.since < (this.glowing.isPointing ? POINT.ms : GLOW_MS)
  }

  /** A warm light that beats three times, or stays still when the player wants no motion. */
  showGlow(now: number, zoom: number, hasMotion: boolean): void {
    this.glow.clear()
    if (!this.glowing || !this.isGlowing(now)) return
    const { area: { x, y, width, height }, since, isPointing } = this.glowing
    if (isPointing) {
      this.showPointer(this.glowing.area, (now - since) / POINT.ms, zoom, hasMotion)
      return
    }
    const share = (now - since) / GLOW_MS
    const beat = hasMotion ? (1 - share) * Math.abs(Math.cos(share * GLOW_BEATS * Math.PI)) : 0.6
    this.glow.rect(x, y, width, height).fill({ color: SIGN_COLORS.lamp, alpha: 0.55 * beat })
    for (const [ring, distance] of [4, 9, 15].entries()) {
      const away = (distance * (hasMotion ? 1 + share : 1)) / zoom
      this.glow.rect(x - away, y - away, width + away * 2, height + away * 2).stroke({ color: SIGN_COLORS.lamp, width: (6 - ring) / zoom, alpha: (0.9 - ring * 0.28) * beat })
    }
  }

  /** A frame that beats without ever going out, then fades. Its dark line keeps it readable on a light room. */
  private showPointer({ x, y, width, height }: ScreenRect, share: number, zoom: number, hasMotion: boolean): void {
    const wave = hasMotion ? Math.abs(Math.cos(share * POINT.beats * Math.PI)) : 1
    const fade = hasMotion ? Math.min(1, (1 - share) / (1 - POINT.fadeFrom)) : 1
    const beat = (POINT.faint + (1 - POINT.faint) * wave) * fade
    const ring = (away: number, color: string, thickness: number, alpha: number) =>
      this.glow.rect(x - away / zoom, y - away / zoom, width + (away * 2) / zoom, height + (away * 2) / zoom).stroke({ color, width: thickness / zoom, alpha })
    this.glow.rect(x, y, width, height).fill({ color: SIGN_COLORS.lamp, alpha: 0.3 * wave * fade })
    ring(10 + 4 * wave, SIGN_COLORS.lamp, 6, 0.4 * beat)
    ring(3, SIGN_COLORS.outline, 9, 0.8 * fade)
    ring(3, SIGN_COLORS.lamp, 5, beat)
  }

  private drawSolidFrame({ x, y, width, height }: ScreenRect, color: string, line: number): void {
    this.choice.rect(x, y, width, height).stroke({ color: SIGN_COLORS.outline, width: line * 7, alignment: 0.5 })
    this.choice.rect(x, y, width, height).stroke({ color, width: line * 4, alignment: 0.5 })
  }

  private drawDashedFrame({ x, y, width, height }: ScreenRect, color: string, line: number): void {
    this.choice.rect(x, y, width, height).stroke({ color: SIGN_COLORS.outline, width: line * 2.4, alignment: 0.5 })
    const dash = line * 3
    for (let left = x; left < x + width; left += dash * 2) {
      const length = Math.min(dash, x + width - left)
      this.choice.rect(left, y - line / 2, length, line).rect(left, y + height - line / 2, length, line)
    }
    for (let top = y; top < y + height; top += dash * 2) {
      const length = Math.min(dash, y + height - top)
      this.choice.rect(x - line / 2, top, line, length).rect(x + width - line / 2, top, line, length)
    }
    this.choice.fill(color)
  }

  private drawCross({ x, y, width, height }: ScreenRect, line: number): void {
    const inset = Math.min(12, width / 5)
    const draw = (color: string, thickness: number) =>
      this.choice
        .moveTo(x + inset, y + inset).lineTo(x + width - inset, y + height - inset)
        .moveTo(x + width - inset, y + inset).lineTo(x + inset, y + height - inset)
        .stroke({ color, width: thickness, cap: 'round' })
    draw(SIGN_COLORS.outline, line * 6)
    draw(SIGN_COLORS.line, line * 3)
  }
}

/** In art pixels, for a constant or slowly growing size on screen. */
const signSize = (zoom: number) => Math.min(SIGN_SIZE.max, Math.max(SIGN_SIZE.min, SIGN_SIZE.atZoom1 * zoom)) * (SIGN_BOX / 28) / zoom

function hatchTexture(): Texture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 12
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if ((x + y) % 12 < 4) context.fillRect(x, y, 1, 1)
  const texture = Texture.from(canvas)
  texture.source.scaleMode = 'nearest'
  return texture
}

/** Slanted lines for a bad level, straight ones for an average one. */
let hatches: { slanted: Texture; straight: Texture } | undefined

function hatchPieces(): { slanted: Texture; straight: Texture } {
  if (hatches) return hatches
  const canvas = document.createElement('canvas')
  canvas.width = HATCH_PX * 2
  canvas.height = HATCH_PX
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  for (let y = 0; y < HATCH_PX; y++) {
    for (let x = 0; x < HATCH_PX; x++) {
      if ((x + y) % 12 < 4) context.fillRect(x, y, 1, 1)
      if (x % 6 < 1) context.fillRect(HATCH_PX + x, y, 1, 1)
    }
  }
  const { source } = Texture.from(canvas)
  source.scaleMode = 'nearest'
  const piece = (left: number) => new Texture({ source, frame: new Rectangle(left, 0, HATCH_PX, HATCH_PX) })
  hatches = { slanted: piece(0), straight: piece(HATCH_PX) }
  return hatches
}
