import type { FindKind } from '../../../src/data/places.ts'
import { FIND_CELLS, FIND_GLOW_PX } from '../../../src/render/atlas/parts.ts'
import { CELL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { BRASS, mix } from '../colors.ts'
import { Pixels, random } from '../engine.ts'
import { PALE } from './facades.ts'

/*
 * What was under the rubble. It belongs to its building: it is laid on a bare wall that has been repaired, between its cornice and its skirting, without any background of its own.
 * `stone` is in pale greys and takes the color of the walls, `own` keeps its colors, `lit` is what shines at night.
 */

export interface PaintedFind { stone?: Pixels; own: Pixels; lit?: Pixels }

const FIND_PX = FIND_CELLS * CELL_PX
/** Under the cornice, over the skirting. */
const WALL = { top: 9, bottom: 45 }

export function paintFind(kind: FindKind): PaintedFind {
  return kind === 'fresco' ? paintFresco() : kind === 'fireplace' ? paintFireplace() : paintVault()
}

/** Slow changes from 0 to 1 over the picture, for edges that time has worn. */
function wear(seed: number, step: number): (x: number, y: number) => number {
  const next = random(seed)
  const wide = Math.ceil(FIND_PX / step) + 2
  const grid = Array.from({ length: wide * (Math.ceil(ROOM_PX / step) + 2) }, next)
  const smooth = (share: number) => share * share * (3 - 2 * share)
  return (x, y) => {
    const [left, top] = [Math.floor(x / step), Math.floor(y / step)]
    const [across, down] = [smooth(x / step - left), smooth(y / step - top)]
    const row = (line: number) => grid[line * wide + left] * (1 - across) + grid[line * wide + left + 1] * across
    return row(top) * (1 - down) + row(top + 1) * down
  }
}

/** Painted on the plaster itself: it stops where the plaster fell, and the wall shows through the oldest colors. */
function paintFresco(): PaintedFind {
  const full = new Pixels(FIND_PX, ROOM_PX)
  const { top, bottom } = WALL
  const next = random(4)
  // A sky of gold and blue over the hills, a town, a procession.
  full.rect(0, top, FIND_PX, 9, '#86b2bc').rect(0, top + 6, FIND_PX, 5, '#b2cdbd').rect(0, top + 11, FIND_PX, 6, '#ecd9a2')
  full.ellipse(103, 16, 6, 6, '#e3c06c').ellipse(103, 16, 4, 4, '#f2dda0')
  full.ellipse(24, 32, 30, 10, '#8a9f62').ellipse(76, 32, 34, 9, '#9fb06c').ellipse(120, 33, 22, 10, '#8a9f62').rect(0, 31, FIND_PX, 14, '#ccb272').rect(0, 31, FIND_PX, 1, '#e2ce90')
  for (let furrow = 0; furrow < 9; furrow++) full.line(4 + furrow * 15, 32, furrow * 17 - 6, 44, '#b89d5e')
  for (const [x, height, color] of [[17, 11, '#b9745c'], [23, 7, '#d6bb8c'], [28, 14, '#c58c68'], [34, 7, '#dccba8'], [39, 9, '#c58c68']] as const) full.rect(x, 26 - height, 5, height + 1, color).rect(x + 3, 26 - height, 2, height + 1, mix(color, '#6b3b2c', 0.35)).polygon([[x - 1, 26 - height], [x + 2.5, 23 - height], [x + 6, 26 - height]], '#9a4a36').rect(x + 1, 28 - height, 1, 2, '#6b4a3c')
  for (const [x, tall] of [[10, 8], [48, 9], [52, 7], [114, 9]]) full.ellipse(x, 22, 2, tall, '#4d6b4c').line(x, 30, x, 31, '#6b4f3a')
  for (const [x, robe, hood] of [[58, '#bb4a35', '#8a3325'], [68, '#44709b', '#35506c'], [78, '#dea645', '#a47a34'], [88, '#f0e4ca', '#b9ab8e'], [98, '#834773', '#58304c']] as const) {
    full.ellipse(x + 3, 22, 4.5, 4.5, '#e6c878').ellipse(x + 3, 23, 2.6, 3, '#d3a37e').rect(x + 1, 20, 5, 2, hood)
    full.polygon([[x, 26], [x + 7, 26], [x + 9, 43], [x - 2, 43]], robe).line(x + 5, 27, x + 7, 42, hood).line(x + 2, 29, x + 1, 42, mix(robe, '#fff0d4', 0.25)).line(x + 1, 31, x - 2, 34, '#d3a37e')
  }
  // The red line of the painter, under a row of leaves.
  full.rect(0, top + 1, FIND_PX, 1, '#96452f').rect(0, bottom - 2, FIND_PX, 1, '#96452f')

  const own = new Pixels(FIND_PX, ROOM_PX)
  const [slow, quick] = [wear(12, 13), wear(40, 4)]
  const gone = [[47, 41, 8, 5], [88, 12, 9, 4], [113, 38, 8, 7], [8, 36, 7, 6]]
  /** Above 0, the paint is still there. */
  const paintAt = (x: number, y: number) => {
    const rough = slow(x, y) * 21 + quick(x, y) * 8
    const sides = Math.min(x, FIND_PX - 1 - x) - rough + 4
    const ends = Math.min((y - top + 3) * 3.4, (bottom - y + 2.4) * 3.4) - rough + 7
    const patches = gone.map(([middleX, middleY, across, up]) => (Math.hypot((x - middleX) / across, (y - middleY) / up) - 1) * 6 + (quick(x, y) - 0.5) * 7)
    return Math.min(sides, ends, ...patches)
  }
  for (let y = top; y < bottom; y++) {
    for (let x = 0; x < FIND_PX; x++) {
      const left = paintAt(x, y)
      if (left <= 0) {
        // The plaster that fell leaves a small step, dark under the light that comes from the left.
        if (paintAt(x + 1, y) > 0 || paintAt(x, y + 1) > 0) own.dot(x, y, '#4a342866')
        else if (paintAt(x - 1, y) > 0 || paintAt(x, y - 1) > 0) own.dot(x, y, '#fff4dc88')
        continue
      }
      const i = (y * FIND_PX + x) * 4
      const color = `#${[0, 1, 2].map((channel) => full.data[i + channel].toString(16).padStart(2, '0')).join('')}`
      // Pale where it rubbed off, near its edges first.
      const isRubbed = quick(x + 1, y) + slow(x, y) * 0.4 > (left < 4 ? 0.62 : 1.02) || next() < 0.02
      own.dot(x, y, color + (isRubbed ? '70' : 'e0'))
    }
  }
  // Fine cracks over it.
  for (const [fromX, fromY, length] of [[35, 10, 26], [84, 18, 24], [64, 9, 12]]) {
    let x = fromX
    for (let step = 0; step < length; step++) {
      if (paintAt(x, fromY + step) > 0) own.dot(x, fromY + step, '#4a342890')
      if (step % 3 === 0) x += next() < 0.6 ? 1 : -1
    }
  }
  return { own }
}

/** Built in the wall: its hood goes up through the cornice, its hearth is part of the floor. */
function paintFireplace(): PaintedFind {
  const stone = new Pixels(FIND_PX, ROOM_PX)
  const own = new Pixels(FIND_PX, ROOM_PX)
  const { base, light, shade, dark, deep } = PALE
  // Soot of so many winters, on the wall over the mantel.
  const soot = wear(9, 6)
  for (let y = 9; y < 45; y++) {
    for (let x = 18; x < 110; x++) {
      const away = Math.max(0, Math.abs(x - 64) - 27) / 16 + Math.max(0, y - 22) / 26
      const thick = 1 - away - soot(x, y) * 0.6
      // The hood itself is black over the fire only.
      const isHood = Math.abs(x - 64) < 23 + Math.max(0, y - 5) * 0.75 && y < 30
      if (isHood ? y > 13 && thick * 30 + soot(x + 7, y * 1.3) * 12 > Math.abs(x - 64) + (29 - y) * 1.4 : thick > 0.1) own.dot(x, y, thick > 0.45 && !isHood ? '#2a1a1450' : '#2a1a142c')
    }
  }
  // The hood, course by course.
  for (let y = 0; y < 23; y++) {
    const half = 22 + Math.round((y / 22) ** 1.6 * 13)
    const isJoint = y > 6 && y % 5 === 1
    stone.rect(64 - half, y, half * 2, 1, isJoint ? shade : base).rect(64 - half, y, 5, 1, light).rect(64 + half - 6, y, 6, 1, shade).rect(64 + half - 1, y, 1, 1, dark)
    if (y > 6 && !isJoint) for (let joint = 64 - half + 12 + (Math.floor(y / 5) % 2) * 9; joint < 64 + half - 8; joint += 18) stone.dot(joint, y, shade)
  }
  // The cornice of the room turns around it.
  stone.rect(39, 1, 50, 2, light).rect(40, 3, 48, 2, base).rect(40, 5, 48, 1, dark).rect(41, 6, 46, 1, shade)
  // Mantel, then two jambs that end in paws on the hearth.
  stone.rect(24, 22, 80, 2, light).rect(24, 24, 80, 2, base).rect(24, 26, 80, 1, dark).rect(27, 27, 74, 2, shade).rect(27, 29, 74, 1, deep)
  for (const x of [28, 86]) {
    stone.rect(x, 27, 14, 23, base).rect(x, 27, 3, 23, light).rect(x + 11, 27, 3, 23, shade).rect(x + 13, 27, 1, 23, dark)
    stone.ellipse(x + 7, 32, 6, 4, light).ellipse(x + 7, 33, 4, 3, shade).ellipse(x + 7, 32, 2, 2, light)
    stone.rect(x + 4, 38, 1, 9, shade).rect(x + 7, 38, 1, 9, shade).rect(x + 10, 38, 1, 9, dark)
    stone.rect(x - 2, 46, 18, 5, base).rect(x - 2, 46, 18, 1, light).rect(x - 2, 50, 18, 1, dark)
  }
  // The hearth comes forward on the floor.
  stone.rect(22, 50, 84, 5, base).rect(22, 50, 84, 1, light).rect(22, 54, 84, 1, dark)
  for (const x of [43, 64, 85]) stone.rect(x, 51, 1, 3, shade)
  stone.rect(23, 55, 84, 1, '#4d403866')
  // A black back, bricks that the fire has reddened.
  own.rect(42, 30, 44, 20, '#22140f')
  for (let y = 31; y < 48; y += 4) for (let x = 43 + (y % 8 === 3 ? 0 : 5); x < 85; x += 10) own.rect(x, y, Math.min(9, 86 - x), 3, y > 38 ? '#4a2417' : '#321a12')
  own.rect(42, 30, 44, 2, '#150c09').rect(42, 30, 2, 20, '#150c09').rect(47, 47, 34, 1, '#8b8177').rect(49, 45, 1, 5, '#6d655d').rect(78, 45, 1, 5, '#6d655d')
  own.line(53, 47, 74, 44, '#5e3a22', 3).line(54, 43, 75, 47, '#744a2c', 3).rect(50, 49, 28, 1, '#a24a20')
  paintFlames(own)
  // Arms of the family, a little faded.
  own.polygon([[58, 9], [71, 9], [70, 16], [64.5, 20], [59, 16]], BRASS.base).polygon([[59, 10], [64, 10], [64, 18], [60, 15]], '#a5483a').polygon([[65, 10], [70, 10], [69, 15], [65, 18]], '#4c6a86').rect(58, 9, 13, 1, BRASS.light)
  for (const x of [31, 95]) own.rect(x, 21, 4, 1, BRASS.base).rect(x + 1, 15, 2, 6, '#efe3c6').rect(x + 1, 13, 2, 2, '#ffc66a')
  // Tongs and a shovel against the wall.
  own.line(18, 28, 20, 50, '#4a443f').line(22, 28, 21, 50, '#5b544d').rect(19, 47, 4, 4, '#5b544d').rect(17, 27, 7, 1, '#4a443f')

  const lit = new Pixels(FIND_PX, ROOM_PX)
  for (const [across, up, opacity] of [[34, 17, '16'], [26, 12, '1c'], [18, 8, '26']] as const) lit.ellipse(64, 47, across, up, `#ff8a3a${opacity}`)
  paintFlames(lit)
  for (const x of [31, 95]) lit.ellipse(x + 2, 14, 6, 6, '#ffc66a30').rect(x + 1, 13, 2, 2, '#ffe0a0')
  return { stone, own, lit }
}

function paintFlames(p: Pixels): void {
  p.ellipse(64, 43, 9, 6, '#c85524').ellipse(59, 41, 3, 7, '#c85524').ellipse(66, 38, 3, 8, '#c85524').ellipse(71, 42, 3, 5, '#c85524')
  p.ellipse(64, 44, 6, 5, '#eb9a3c').ellipse(65, 41, 2, 6, '#eb9a3c').ellipse(64, 45, 3, 3, '#ffe2a0')
  for (const [x, y] of [[58, 34], [68, 32]]) p.dot(x, y, '#ffb65a')
}

/** Three bays that carry the ceiling. Between their ribs a sky of stars, worn away towards the bottom: there the wall is the one of the building. */
function paintVault(): PaintedFind {
  const stone = new Pixels(FIND_PX, ROOM_PX)
  const own = new Pixels(FIND_PX, ROOM_PX)
  const lit = new Pixels(FIND_PX, ROOM_PX)
  const { base, light, shade, dark, deep } = PALE
  const columns = [6, 44, 83, 121]
  const spring = 27
  const next = random(21)
  const [slow, quick] = [wear(77, 9), wear(5, 3)]
  const archTop = 8
  const heightAt = (from: number, to: number, x: number) => {
    const radius = (to - from) / 2
    const across = (x + 0.5 - (from + to) / 2) / radius
    return Math.abs(across) >= 1 ? spring : spring - Math.sqrt(1 - across * across) * (spring - archTop)
  }
  for (let bay = 0; bay < 3; bay++) {
    const [from, to] = [columns[bay], columns[bay + 1]]
    const middle = (from + to) / 2
    for (let x = from; x <= to; x++) {
      const top = heightAt(from, to, x)
      for (let y = Math.ceil(top); y < 38; y++) {
        const left = 36 - y - slow(x, y) * 13 - quick(x, y) * 4
        if (left <= 0) continue
        const isRubbed = left < 2.5 || quick(x + 1, y + 1) > 0.88
        own.dot(x, y, (y < 14 ? '#2f5478' : y < 22 ? '#386288' : '#4a7797') + (isRubbed ? '78' : 'ea'))
      }
    }
    for (let star = 0; star < 17; star++) {
      const [x, y] = [from + 4 + next() * (to - from - 8), archTop + 3 + next() * 19]
      if (y < heightAt(from, to, x) + 3) continue
      own.dot(x, y, star % 3 ? '#e6c878' : '#f4dd9c')
      if (star % 4 === 0) own.dot(x - 1, y, '#c9a55a').dot(x + 1, y, '#c9a55a').dot(x, y - 1, '#c9a55a').dot(x, y + 1, '#c9a55a')
    }
    // Two ribs cross at the key of the vault; the arch in front is thicker.
    for (let step = 0; step <= 60; step++) {
      const x = from + ((to - from) * step) / 60
      const away = Math.abs(x - middle) / ((to - from) / 2)
      const back = spring - Math.sqrt(1 - away ** 2.6) * (spring - archTop - 5)
      stone.rect(x, back, 2, 1, shade).rect(x, back + 1, 2, 1, dark)
    }
    for (let x = from; x <= to; x++) {
      const [top, nextTop] = [Math.round(heightAt(from, to, x)), Math.round(heightAt(from, to, x < middle ? x - 1 : x + 1))]
      stone.rect(x, top - 1, 1, 1, light).rect(x, top, 1, Math.max(3, nextTop - top + 2), base).rect(x, Math.max(top + 2, nextTop + 1), 1, 1, dark)
    }
    stone.rect(middle - 3, archTop - 1, 7, 7, light).rect(middle + 3, archTop - 1, 1, 7, dark).rect(middle - 3, archTop + 5, 7, 1, dark)
    own.ellipse(middle + 0.5, archTop + 2, 2.5, 2.5, BRASS.base).dot(middle, archTop + 1, BRASS.rim)
    // A lamp of oil on its chain.
    const lamp = middle
    own.rect(lamp, archTop + 6, 1, 12, '#6b5230').rect(lamp - 3, 26, 7, 1, BRASS.light).rect(lamp - 2, 27, 5, 2, BRASS.base).rect(lamp - 1, 29, 3, 1, BRASS.dark).rect(lamp, 24, 1, 2, '#ffd88a')
    lit.ellipse(lamp + 0.5, 25, 15, 13, '#ffb65a16').ellipse(lamp + 0.5, 25, 9, 8, '#ffb65a20').rect(lamp - 3, 26, 7, 1, BRASS.light).rect(lamp - 2, 27, 5, 2, BRASS.base).rect(lamp - 1, 23, 3, 3, '#ffd88a').rect(lamp, 22, 1, 3, '#fff3cf')
  }
  for (const x of columns) {
    // The capital receives the ribs, the base stands on the floor.
    stone.rect(x - 2, 30, 6, 18, base).rect(x - 2, 30, 2, 18, light).rect(x + 2, 30, 2, 18, shade).rect(x + 3, 30, 1, 18, dark)
    stone.rect(x - 5, 25, 12, 2, light).rect(x - 4, 27, 10, 2, base).rect(x - 3, 29, 8, 1, dark).rect(x + 5, 25, 2, 2, shade)
    stone.rect(x - 4, 47, 10, 2, light).rect(x - 5, 49, 12, 3, base).rect(x - 5, 49, 12, 1, light).rect(x - 5, 52, 12, 1, deep).rect(x + 6, 53, 3, 1, '#4d403855')
    lit.rect(x - 2, 30, 1, 14, '#ffb65a40')
  }
  return { stone, own, lit }
}

/** Around a find, in clear steps like every light of the tower. */
export function paintFindGlow(): Pixels {
  const { width, height } = FIND_GLOW_PX
  const p = new Pixels(width, height)
  for (const share of [1, 0.85, 0.7, 0.55, 0.4]) p.ellipse(width / 2, height / 2, (width / 2) * share, (height / 2) * share, '#ffc86a08')
  return p
}

