import { countOutlines, wallsOf } from '../sim/outlines.ts'
import { TICKS_PER_DAY, at, timeOfDay } from '../sim/time.ts'
import type { BuildingView, HeapView } from '../worker/protocol.ts'
import type { TowerAtlas } from './atlas/loadAtlas.ts'
import { CATS, CLOCK, FRONTS, HEAP_PX, RAY_PX } from './atlas/parts.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import { CROWNS, FACE_PX, Face, crownSpan, faceAt, facadeAt, topOf } from './facades.ts'
import { hash } from './hash.ts'
import { Layer, colorOf } from './layer.ts'
import type { VisibleArea } from './roomsView.ts'
import { rayCell, thingOn } from './ruinView.ts'

/** One heap in so many has a cat, or pigeons. */
const CAT_ONE_IN = 9
const PIGEONS_ONE_IN = 6
const CAT_PX = { width: 18, height: 8, breath: 1700, step: 110, speed: 0.17 }
const PIGEON_PX = { width: 11, height: 7, step: 90 }
/** What a cleared heap leaves behind it, in real time: a game is often paused while one builds. */
const CLEARING_MS = { dust: 1300, cat: 1500, pigeons: 2600 }
const DUST = { puffs: 11, stones: 12, color: [0.86, 0.77, 0.64] } as const
const MOTES_IN_RAY = 6
const BATS = { from: at(19, 20), to: at(22, 40), fade: 35, perHeap: 1.4, most: 18, tour: 9500, step: 75 }
const LINEN = { from: 2, sag: 10, spacing: 22, piece: 6, sway: 2600 }
/** A dead clock is right twice a day. */
const STOPPED_AT = at(10, 10)

interface Clearing {
  heap: HeapView
  startedAt: number
}

/** A line of clothes across a street. */
interface Line {
  left: number
  right: number
  y: number
  luck: number
}

interface Heap extends HeapView {
  y: number
  ray: number | undefined
}

export interface RuinFrame {
  view: BuildingView
  area: VisibleArea
  tick: number
  now: number
  /** Milliseconds since the last frame, 0 in a paused game. */
  elapsed: number
  night: number
  /** How much of the sun the bad weather hides, from 0 to 1. */
  cloudCover: number
  hasMotion: boolean
}

/** What moves in an old town: animals, dust, clothes in the wind. It changes no rule, and nothing of it moves when the player asked for less motion. */
export class RuinLife {
  /** On the heaps, behind the people. */
  readonly behind = new Layer()
  /** In front of everything. */
  readonly front = new Layer()
  private readonly atlas: TowerAtlas
  private heaps: Heap[] = []
  private lines: Line[] = []
  private clearings: Clearing[] = []
  private known: BuildingView | undefined
  /** Of bats, motes and clothes, in milliseconds: they stop with the game. */
  private motion = 0

  constructor(atlas: TowerAtlas) {
    this.atlas = atlas
  }

  reset(): void {
    this.known = undefined
    this.heaps = []
    this.lines = []
    this.clearings = []
  }

  show(view: BuildingView, now: number): void {
    const isBuried = (heap: HeapView) => !heap.find
    if (this.known) {
      const left = new Set(view.heaps?.filter(isBuried).map(({ id }) => id))
      this.clearings.push(...(this.known.heaps ?? []).filter((heap) => isBuried(heap) && !left.has(heap.id)).map((heap) => ({ heap, startedAt: now })))
    }
    this.known = view
    this.heaps = (view.heaps ?? []).filter(isBuried).map((heap) => ({ ...heap, y: (view.spans.length - 1 - heap.level) * LEVEL_PX, ray: rayCell(view, heap) }))
    this.lines = linesOf(view)
  }

  draw(frame: RuinFrame): void {
    const { view, area, tick, night, hasMotion } = frame
    const sun = (1 - night) * (1 - frame.cloudCover)
    this.motion += hasMotion ? frame.elapsed : 0
    this.behind.clear()
    this.front.clear()
    const light = (share = 1, alpha = 1) => colorOf((1 - night * 0.58) * share, (1 - night * 0.58) * share, (1 - night * 0.45) * share, alpha)
    const isSeen = (x: number, y: number, width: number, height: number) => x < area.right && x + width > area.left && y < area.bottom && y + height > area.top
    for (const heap of this.heaps) {
      if (!isSeen(heap.x * CELL_PX, heap.y, heap.width * CELL_PX, LEVEL_PX)) continue
      if (hasCat(heap)) this.drawCat(heap, light(), hasMotion)
      else if (hasPigeons(view, heap)) this.drawPigeons(heap, light())
      if (hasMotion && heap.ray !== undefined && sun > 0.1) this.drawMotes(heap, heap.ray, sun)
    }
    for (const line of this.lines) if (isSeen(line.left, line.y, line.right - line.left, LEVEL_PX)) this.drawLine(line, light())
    this.drawClock(view, tick)
    if (hasMotion) {
      this.drawBats(view, tick)
      this.drawClearings(view, frame.now, light)
    } else this.clearings = []
    this.behind.flush()
    this.front.flush()
  }

  private drawCat({ id, x, y, width }: Heap, color: number, hasMotion: boolean): void {
    const breath = hasMotion ? Math.floor(this.motion / CAT_PX.breath + (id % 7) / 7) % 2 : 0
    const cat = this.atlas.part(`cat.asleep.${breath}.${id % CATS}`)
    if (cat) this.behind.addPicture(cat, catX(x, width), y + HEAP_PX.foot - HEAP_PX.height - CAT_PX.height + 1, color)
  }

  private drawPigeons({ id, x, y, width }: Heap, color: number): void {
    const pigeon = this.atlas.part('pigeon.stand')
    if (!pigeon) return
    for (const [index, share] of [0.42, 0.55].entries()) {
      // They peck now and then.
      const isDown = Math.floor(this.motion / 420 + hash(id, index)) % 7 === 0
      this.behind.addPicture(pigeon, Math.round((x + width * share) * CELL_PX), y + HEAP_PX.foot - HEAP_PX.height - PIGEON_PX.height + 1 + (isDown ? 1 : 0), color)
    }
  }

  private drawMotes({ id, y }: Heap, ray: number, day: number): void {
    for (let mote = 0; mote < MOTES_IN_RAY; mote++) {
      const luck = hash(id, mote + 40)
      const turn = (this.motion / (9000 + (luck % 5000)) + (luck % 97) / 97) % 1
      const down = 14 + turn * 36
      const x = ray * CELL_PX + RAY_PX.left + (down - 12) * 1.15 + ((luck >> 8) % 24) + Math.sin(turn * 9 + luck) * 4
      this.behind.addRectangle(Math.round(x), Math.round(y + down), luck % 3 ? 1 : 2, 1, colorOf(1, 0.95, 0.8, day * 0.85 * Math.sin(turn * Math.PI)))
    }
  }

  private drawLine({ left, right, y, luck }: Line, color: number): void {
    const length = right - left
    const heightAt = (x: number) => y + (4 * LINEN.sag * (x - left) * (right - x)) / length ** 2
    const rope = colorOf(0.23, 0.17, 0.14)
    for (let x = left; x < right; x += LINEN.piece) this.front.addRectangle(x, Math.round(heightAt(x)), Math.min(LINEN.piece, right - x), 1, rope)
    for (let index = 0, x = left + 5; x + 18 < right; index++, x += LINEN.spacing) {
      const kind = hash(luck, index)
      if (kind % 6 === 0) continue
      const picture = this.atlas.part(`linen.${kind % FRONTS.linen}`)
      const wind = Math.round(Math.sin(this.motion / LINEN.sway + x / 40 + (luck % 63) / 10) * 1.2)
      if (picture) this.front.addPicture(picture, x + wind, Math.round(heightAt(x + 9)), color)
    }
  }

  /** The hands of a clock tell the hour of the game. In ruin, it stopped one morning. */
  private drawClock(view: BuildingView, tick: number): void {
    for (let index = 0; index < countOutlines(view); index++) {
      const { x } = wallsOf(view, index)
      const top = topOf(view, x)
      if (!top || facadeAt(view, x)?.crown !== 'clock') continue
      const crown = crownSpan(view, top.level, top)
      if (!crown) continue
      const time = faceAt(view, x, top.level) < Face.Painted ? STOPPED_AT : timeOfDay(tick)
      const middle = { x: crown.start * CELL_PX + CLOCK.x, y: (view.spans.length - 1 - top.level) * LEVEL_PX - CROWNS.clock.height - 12 + CLOCK.y }
      const hand = (turn: number, length: number, width: number) => {
        for (let step = 0; step < length; step++) this.behind.addRectangle(Math.round(middle.x + Math.sin(turn * Math.PI * 2) * step - width / 2), Math.round(middle.y - Math.cos(turn * Math.PI * 2) * step - width / 2), width, width, colorOf(0.2, 0.12, 0.09))
      }
      hand(time / (TICKS_PER_DAY / 2), CLOCK.hour, 3)
      hand(time / 60, CLOCK.minute, 2)
    }
  }

  /** In the evening they leave the cellars where there is still something to hide in, and turn around their building. */
  private drawBats(view: BuildingView, tick: number): void {
    const time = timeOfDay(tick)
    const share = Math.min(1, (time - BATS.from) / BATS.fade, (BATS.to - time) / BATS.fade)
    const pictures = [0, 1].map((step) => this.atlas.part(`bat.${step}`))
    if (share <= 0) return
    for (let index = 0; index < countOutlines(view); index++) {
      const walls = wallsOf(view, index)
      const inCellar = this.heaps.filter(({ x, level }) => level < view.size.basements && x >= walls.x && x < walls.x + walls.width).length
      const count = Math.round(Math.min(BATS.most, inCellar * BATS.perHeap) * share)
      const street = (view.size.floors - 0.4) * LEVEL_PX
      const climb = (walls.top - view.size.basements + 4) * LEVEL_PX
      for (let bat = 0; bat < count; bat++) {
        const luck = hash(index + 5, bat)
        const turn = (this.motion / (BATS.tour + (luck % 4000)) + (luck % 101) / 101) % 1
        const side = bat % 2 ? 1 : -1
        const wall = side > 0 ? (walls.x + walls.width) * CELL_PX + FACE_PX / 2 : walls.x * CELL_PX - FACE_PX / 2
        const x = wall + side * Math.sin(turn * 21 + luck) * (14 + turn * 46) - side * turn * turn * walls.width * CELL_PX * 0.5
        const y = street - turn * climb + Math.sin(turn * 33 + luck) * 12
        const picture = pictures[Math.floor((this.motion + luck) / BATS.step) % 2]
        if (picture) this.front.addPicture(picture, Math.round(x), Math.round(y), colorOf(1, 1, 1, Math.min(1, turn * 12, (1 - turn) * 6)))
      }
    }
  }

  private drawClearings(view: BuildingView, now: number, light: (share?: number, alpha?: number) => number): void {
    this.clearings = this.clearings.filter(({ startedAt }) => now - startedAt < CLEARING_MS.pigeons)
    for (const { heap, startedAt } of this.clearings) {
      const age = now - startedAt
      const y = (view.spans.length - 1 - heap.level) * LEVEL_PX
      if (age < CLEARING_MS.dust) this.drawDust(heap, y, age / CLEARING_MS.dust, light)
      if (hasCat(heap) && age < CLEARING_MS.cat) this.drawEscape(view, heap, y, age, light)
      if (heap.level >= view.size.basements) this.drawFlight(heap, y, age, light, hasPigeons(view, heap) ? 7 : 3)
    }
  }

  private drawDust({ id, x, width }: HeapView, y: number, share: number, light: (share?: number, alpha?: number) => number): void {
    const puff = this.atlas.part('puff')
    const [left, length] = [x * CELL_PX, width * CELL_PX]
    const [red, green, blue] = DUST.color
    for (let index = 0; puff && index < DUST.puffs; index++) {
      const luck = hash(id, index + 60)
      const size = (0.5 + (luck % 50) / 100) * (0.7 + share * 1.1)
      const from = left + ((index + 0.5) / DUST.puffs) * length
      const alpha = 0.95 * (1 - share) ** 1.3
      const color = light(1, alpha)
      const channel = (shift: number, own: number) => (((color >>> shift) & 255) / 255) * own
      this.front.add(puff.texture, from + ((index + 0.5) / DUST.puffs - 0.5) * share * 60 - (puff.width * size) / 2, y + HEAP_PX.foot - puff.height * size - share * (10 + (luck % 22)) + 4, colorOf(channel(0, red), channel(8, green), channel(16, blue), alpha), size, size)
    }
    for (let index = 0; index < DUST.stones; index++) {
      const luck = hash(id, index + 90)
      const time = share * 1.6
      const x = left + (luck % length) + ((luck >> 9) % 80 - 40) * time
      const drop = y + HEAP_PX.foot - 12 - (30 + ((luck >> 5) % 40)) * time + 90 * time * time
      if (drop < y + HEAP_PX.foot) this.front.addRectangle(Math.round(x), Math.round(drop), 2 + (luck % 2), 2, luck % 2 ? light(0.62) : colorOf(0.66, 0.36, 0.24))
    }
  }

  /** Woken up, the cat leaves by the nearest wall. */
  private drawEscape(view: BuildingView, { id, x, width, level }: HeapView, y: number, age: number, light: (share?: number, alpha?: number) => number): void {
    const cat = this.atlas.part(`cat.run.${Math.floor(age / CAT_PX.step) % 2}.${id % CATS}`)
    const span = view.spans[level].find(({ start, end }) => x >= start && x < end)
    if (!cat || !span) return
    const isRight = span.end - x - width < x - span.start
    const away = age * CAT_PX.speed * (isRight ? 1 : -1)
    const color = light(1, Math.min(1, (CLEARING_MS.cat - age) / 300))
    const left = Math.max(span.start * CELL_PX, Math.min(span.end * CELL_PX - CAT_PX.width, catX(x, width) + away))
    const top = y + HEAP_PX.foot - CAT_PX.height + 2
    if (isRight) this.front.addPicture(cat, Math.round(left), top, color)
    else this.front.addMirrored(cat, Math.round(left), top, CAT_PX.width, color)
  }

  private drawFlight({ id, x, width }: HeapView, y: number, age: number, light: (share?: number, alpha?: number) => number, count: number): void {
    const share = age / CLEARING_MS.pigeons
    for (let index = 0; index < count; index++) {
      const luck = hash(id, index + 120)
      const side = index % 2 ? 1 : -1
      const pigeon = this.atlas.part(`pigeon.fly.${Math.floor((age + luck) / PIGEON_PX.step) % 2}`)
      if (!pigeon) return
      const away = side * share * (190 + (luck % 170))
      const up = share * (150 + ((luck >> 8) % 130)) * (0.6 + 0.4 * share) + Math.sin(share * 14 + luck) * 4
      const left = Math.round((x + width / 2) * CELL_PX + away + (luck % 40) - 20)
      const color = light(1, Math.min(1, (1 - share) * 4))
      // Every picture looks left.
      if (side > 0) this.front.addMirrored(pigeon, left, Math.round(y + 24 - up), PIGEON_PX.width, color)
      else this.front.addPicture(pigeon, left, Math.round(y + 24 - up), color)
    }
  }
}

const hasCat = ({ id }: HeapView) => !thingOn(id) && hash(id, 21) % CAT_ONE_IN === 0
const hasPigeons = ({ size }: BuildingView, heap: HeapView) => heap.level >= size.basements && !hasCat(heap) && !thingOn(heap.id) && hash(heap.id, 22) % PIGEONS_ONE_IN === 0
const catX = (x: number, width: number) => Math.round((x + width / 2) * CELL_PX - CAT_PX.width / 2)

/** Clothes dry between two buildings whose windows both have their flowers back. */
export function linesOf(view: BuildingView): Line[] {
  const lines: Line[] = []
  for (let index = 0; index + 1 < countOutlines(view); index++) {
    const [near, far] = [wallsOf(view, index), wallsOf(view, index + 1)]
    if (!facadeAt(view, near.x) || !facadeAt(view, far.x)) continue
    const top = Math.min(topOf(view, near.x)?.level ?? 0, topOf(view, far.x)?.level ?? 0)
    for (let level = view.size.basements + LINEN.from; level <= top; level++) {
      const luck = hash(index + 3, level)
      if (luck % 2 === 0 || [near, far].some(({ x }) => faceAt(view, x, level) < Face.Flowers)) continue
      lines.push({ left: (near.x + near.width) * CELL_PX + FACE_PX, right: far.x * CELL_PX - FACE_PX, y: (view.spans.length - 1 - level) * LEVEL_PX + 12, luck })
    }
  }
  return lines
}
