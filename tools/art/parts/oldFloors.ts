import { EDGE_BAYS, EDGE_SIDES, type EdgeBay, type EdgeSide } from '../../../src/render/atlas/parts.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { BRASS, mix, tones, type Color } from '../colors.ts'
import { Pixels, random } from '../engine.ts'

/*
 * Bare floors of old buildings, two cells wide. Walls are in pale greys, like the fronts: the display gives them the color of their building.
 * A floor is painted once, without panes. What repairs it is laid over cell by cell: a window has two leaves, and rubble may stop between them.
 */

/** From a round window, the arcade of the ground floor, or a wall without any opening, where something else is to be seen. */
export type Bay = 'window' | 'arch' | 'blank'
const TILE_PX = 2 * CELL_PX
/** Openings, from the corner of the tile: a round top on straight sides. */
const OPENINGS = { window: { x: 19, y: 11, width: 28, height: 30 }, arch: { x: 15, y: 14, width: 34, height: 34 } }
/** Where the floor starts, and the skirting above it. */
const FLOOR_Y = 49
const SKIRTING_Y = 45
const CORNICE_PX = 8

/** A round top on straight sides. */
function arc(p: Pixels, x: number, y: number, width: number, height: number, color: Color): void {
  forEachRowOfArc(width, height, (row, inset) => p.rect(x + inset, y + row, width - inset * 2, 1, color))
}

function hollow(p: Pixels, x: number, y: number, width: number, height: number): void {
  forEachRowOfArc(width, height, (row, inset) => p.hole(x + inset, y + row, width - inset * 2, 1))
}

function forEachRowOfArc(width: number, height: number, visit: (row: number, inset: number) => void): void {
  const radius = width / 2
  for (let row = 0; row < height; row++) visit(row, row < radius ? Math.round(radius - Math.sqrt(radius * radius - (radius - row - 0.5) ** 2)) : 0)
}

/** As time has left it. The slab is the one of its building. */
export function paintOldFloor(bay: Bay): Pixels {
  const p = new Pixels(TILE_PX, LEVEL_PX)
  const [base, shade, dark] = ['#e2d8cc', '#c8bbb0', '#9d8d86']
  p.rect(0, 0, TILE_PX, ROOM_PX, base).rect(0, 0, TILE_PX, 7, shade).rect(0, 0, TILE_PX, 3, dark)
  // Ends of beams under the ceiling.
  for (let x = 4; x < TILE_PX; x += 12) p.rect(x, 3, 5, 5, '#8a6a52').rect(x, 3, 5, 1, '#a5846a').rect(x, 8, 5, 1, shade)
  if (bay === 'arch') {
    p.rect(8, 10, 48, 38, shade)
    arc(p, 10, 9, 44, 43, '#ffffff')
    arc(p, 13, 12, 38, 40, shade)
    hollow(p, 15, 14, 34, 34)
    p.rect(29, 7, 6, 6, '#ffffff').rect(34, 8, 1, 5, dark)
    p.rect(0, 9, 7, 43, base).rect(0, 9, 2, 43, '#ffffff').rect(6, 9, 2, 43, dark).rect(0, 22, 10, 3, '#ffffff').rect(0, 25, 10, 1, dark).rect(56, 22, 8, 3, '#ffffff').rect(56, 25, 8, 1, dark).rect(62, 9, 2, 43, shade)
  } else if (bay === 'window') {
    arc(p, 16, 8, 34, 35, '#ffffff')
    arc(p, 18, 10, 30, 32, shade)
    hollow(p, 19, 11, 28, 30)
    p.rect(14, 41, 38, 3, '#ffffff').rect(14, 44, 38, 1, dark)
    p.rect(0, 9, 5, 40, base).rect(0, 9, 1, 40, '#ffffff').rect(4, 9, 1, 40, shade)
  }
  // Floor tiles, dark then pale.
  p.rect(0, FLOOR_Y, TILE_PX, 9, '#b5a196').rect(0, FLOOR_Y, TILE_PX, 1, dark)
  for (let x = 0; x < TILE_PX; x += 16) p.rect(x, 50, 8, 4, '#c9b8ab').rect(x + 8, 54, 8, 4, '#c9b8ab')
  return p.rect(0, ROOM_PX, TILE_PX, 6, '#f0ebe4').rect(0, ROOM_PX, TILE_PX, 1, '#ffffff').rect(0, ROOM_PX + 4, TILE_PX, 1, '#d3c8c2').rect(0, LEVEL_PX - 1, TILE_PX, 1, '#857570')
}

/** What a repaired floor has over its walls, one cell wide: a cornice of stucco, a skirting, and slabs of pale stone. */
export function paintTrim(): Pixels {
  const p = new Pixels(CELL_PX, ROOM_PX)
  const stucco = tones('#e6dcca')
  p.rect(0, 0, CELL_PX, 2, '#8d8174').rect(0, 2, CELL_PX, 1, '#b7aa99').rect(0, 3, CELL_PX, 2, stucco.rim).rect(0, 5, CELL_PX, 1, stucco.base).rect(0, 6, CELL_PX, 1, '#b7a893').rect(0, 7, CELL_PX, 1, stucco.base).rect(0, CORNICE_PX, CELL_PX, 1, '#3a2c2838')
  p.rect(0, SKIRTING_Y, CELL_PX, 4, stucco.base).rect(0, SKIRTING_Y, CELL_PX, 1, stucco.rim).rect(0, SKIRTING_Y + 3, CELL_PX, 1, '#a89984')
  p.rect(0, FLOOR_Y, CELL_PX, 9, '#c7b89f').rect(0, FLOOR_Y, CELL_PX, 1, '#8f806c').rect(0, FLOOR_Y + 1, CELL_PX, 1, '#b5a58c').rect(0, 53, CELL_PX, 1, '#ab9b82')
  for (const [x, y] of [[0, 50], [16, 50], [8, 54], [24, 54]]) p.rect(x, y, 1, y === 50 ? 3 : 4, '#ab9b82').rect(x + 1, y === 50 ? 51 : 54, 7, 1, '#d8cab2')
  return p
}

const JOINERY = tones('#ece2ce')
const DOORS = tones('#4b7a63')
/** The sky in a pane: a veil, then the light that slides on it. */
const PANE = { veil: '#c4e2ee2e', shine: '#ffffff4a' }

/** Bars, rail and leaves that close an opening. */
function glaze(p: Pixels, bay: 'window' | 'arch', isShop: boolean): void {
  const { x, y, width, height } = OPENINGS[bay]
  const wood = bay === 'window' ? JOINERY : DOORS
  const [bottom, middle] = [y + height, 32]
  // From the top of the round part to its foot, where the leaves start.
  const spring = y + (bay === 'window' ? 12 : 13)
  forEachRowOfArc(width, height, (row, inset) => {
    const [left, right] = [x + inset, x + width - inset]
    p.rect(left, y + row, right - left, 1, PANE.veil)
    for (const start of [34, 62, 68]) {
      const from = start - row
      p.rect(Math.max(left, from), y + row, Math.max(0, Math.min(right, from + (start === 68 ? 2 : 5)) - Math.max(left, from)), 1, PANE.shine)
    }
  })
  forEachRowOfArc(width, height, (row, inset) => {
    const [left, right] = [x + inset, x + width - inset]
    const edge = row === 0 ? right - left : 2
    p.rect(left, y + row, edge, 1, wood.base).rect(right - edge, y + row, edge, 1, wood.dark).dot(left, y + row, wood.light)
  })
  p.rect(x + 2, y + 1, width - 4, 1, wood.dark)
  // The fan over the transom.
  p.line(middle, spring, middle - 9, y + 4, wood.base).line(middle, spring, middle + 9, y + 4, wood.base).rect(middle - 1, y + 1, 2, spring - y, wood.base)
  p.rect(x, spring, width, 2, wood.light).rect(x, spring + 1, width, 1, wood.dark)
  const foot = isShop ? 7 : bay === 'arch' ? 11 : 0
  if (foot > 0) p.rect(x + 2, bottom - foot, width - 4, foot, wood.base).rect(x + 2, bottom - foot, width - 4, 1, wood.light)
  if (isShop) {
    // A wide pane on each side, over a low panel.
    for (const from of [x + 4, middle + 2]) p.rect(from, bottom - 5, 11, 3, wood.dark).rect(from, bottom - 5, 11, 1, wood.deep)
    p.rect(middle - 1, spring, 2, bottom - spring, wood.base).rect(middle, spring, 1, bottom - spring, wood.dark)
  } else {
    // Two leaves: each has its own stile, in its own cell.
    p.rect(middle - 2, spring, 2, bottom - spring, wood.light).rect(middle, spring, 2, bottom - spring, wood.base).rect(middle - 1, spring + 1, 1, bottom - spring - 1, wood.dark)
    const bars = bay === 'window' ? [spring + 9] : [spring + 7]
    for (const bar of bars) p.rect(x + 2, bar, width - 4, 1, wood.base)
    for (const bar of [x + Math.round((middle - x) / 2), middle + Math.round((x + width - middle) / 2)]) p.rect(bar, spring + 2, 1, bottom - foot - spring - 2, wood.base)
    if (bay === 'arch') {
      for (const from of [x + 4, middle + 3]) p.rect(from, bottom - 9, 10, 6, wood.dark).rect(from, bottom - 9, 10, 1, wood.deep).rect(from, bottom - 4, 10, 1, wood.light)
      p.rect(middle - 3, bottom - 15, 1, 3, BRASS.light).rect(middle + 2, bottom - 15, 1, 3, BRASS.light)
    }
  }
  if (bay === 'window') p.rect(x, bottom - 1, width, 1, wood.dark).rect(14, 41, 38, 3, '#e6dcca').rect(14, 41, 38, 1, '#fbf4e6').rect(14, 44, 38, 1, '#8f8170')
  else p.rect(x, bottom - 1, width, 1, wood.deep).rect(x - 2, bottom, width + 4, 1, '#d8cab2')
}

/** A window or a door as good as new, in its own colors. */
export function paintGlazing(bay: 'window' | 'arch', isShop = false): Pixels {
  const p = new Pixels(TILE_PX, ROOM_PX)
  glaze(p, bay, isShop)
  return p
}

/** The same with a lamp behind, for the night: only the panes, and what they give to the wall. */
export function paintLitGlazing(bay: 'window' | 'arch', isShop = false): Pixels {
  const p = new Pixels(TILE_PX, ROOM_PX)
  const { x, y, width, height } = OPENINGS[bay]
  const closed = paintGlazing(bay, isShop)
  for (const [reach, opacity] of [[7, '12'], [4, '16']] as const) arc(p, x - reach, y - reach + 2, width + reach * 2, height + reach, `#ffbf6a${opacity}`)
  forEachRowOfArc(width, height, (row, inset) => {
    for (let column = x + inset; column < x + width - inset; column++) {
      const isPane = closed.data[((y + row) * TILE_PX + column) * 4 + 3] < 255
      if (isPane) p.dot(column, y + row, row < height * 0.45 ? '#f7cf86' : '#e9b461')
    }
  })
  return p
}

/** The pilaster at the left of a bay, where its neighbour on the left has nothing to show. In pale greys, but in a cellar. */
export function paintPier(bay: keyof typeof PIER_PX): Pixels {
  const p = new Pixels(PIER_PX[bay], LEVEL_PX)
  const tile = bay === 'cellar' ? paintOldCellar(true) : paintOldFloor(bay)
  // Under the cornice, and over the skirting that turns around it.
  for (let y = bay === 'cellar' ? 14 : CORNICE_PX + 1; y < (bay === 'cellar' ? FLOOR_Y : SKIRTING_Y); y++) {
    for (let x = 0; x < p.width; x++) p.dot(x, y, colorIn(tile, x, y)!)
  }
  return p
}
const PIER_PX = { window: 5, arch: 8, cellar: 7 }

/** Of an opaque pixel. */
export function colorIn({ data, width }: Pixels, x: number, y: number): Color | undefined {
  const i = (y * width + x) * 4
  return data[i + 3] === 255 ? `#${[0, 1, 2].map((channel) => data[i + channel].toString(16).padStart(2, '0')).join('')}` : undefined
}

/** Half of a picture two cells wide. */
export function cellOf(tile: Pixels, side: number): Pixels {
  const p = new Pixels(CELL_PX, tile.height)
  for (let y = 0; y < tile.height; y++) p.data.set(tile.data.subarray((y * tile.width + side * CELL_PX) * 4, (y * tile.width + (side + 1) * CELL_PX) * 4), y * CELL_PX * 4)
  return p
}

/** Cellars: a barrel vault of bricks on pillars of stone. `isClean`: washed, whitewashed at the back and swept. */
export function paintOldCellar(isClean: boolean, isBlank = false): Pixels {
  const p = new Pixels(TILE_PX, LEVEL_PX)
  const brick = tones(isClean ? '#b0755a' : '#9a6248')
  const [back, joint, wall] = isClean ? ['#a08d78', '#8f7c68', '#7b6354'] : ['#46352f', '#3f2f2a', '#54403a']
  p.rect(0, 0, TILE_PX, ROOM_PX, isBlank ? mix(back, wall, 0.35) : wall)
  // A plain wall under a lintel of the same bricks as the vaults.
  if (isBlank) {
    for (let y = 20; y < 48; y += 7) p.rect(0, y, TILE_PX, 1, mix(joint, wall, 0.35))
    p.rect(0, 6, TILE_PX, 7, brick.base).rect(0, 6, TILE_PX, 1, brick.light).rect(0, 13, TILE_PX, 1, brick.dark).rect(0, 14, TILE_PX, 2, '#7d6a59')
    for (let x = 0; x < TILE_PX; x += 4) p.rect(x, 7, 1, 6, brick.dark)
  }
  else {
    arc(p, 4, 6, 60, 60, brick.base)
    arc(p, 5, 7, 58, 60, brick.light)
    arc(p, 6, 8, 56, 60, brick.base)
    // Bricks set along the curve.
    for (let ring = 0; ring < 19; ring++) {
      const angle = Math.PI * (ring / 18)
      const [across, up] = [Math.cos(angle), Math.sin(angle)]
      p.line(34 - across * 25, 36 - up * 25, 34 - across * 29, 36 - up * 29, brick.dark)
    }
    arc(p, 10, 12, 48, 60, isClean ? '#7d6a59' : '#3b2c29')
    arc(p, 12, 15, 44, 60, back)
    for (let y = 20; y < 48; y += 7) p.rect(12, y, 44, 1, joint)
    const pillar = tones(isClean ? '#a4947f' : '#8a7b6c')
    p.rect(0, 26, 7, 32, pillar.base).rect(0, 26, 2, 32, isClean ? '#c9b9a2' : '#ab9b88').rect(6, 26, 1, 32, isClean ? '#6d5d50' : '#4d4039').rect(0, 24, 9, 3, isClean ? '#c9b9a2' : '#ab9b88').rect(62, 24, 2, 3, isClean ? '#c9b9a2' : '#ab9b88')
  }
  p.rect(0, 0, TILE_PX, 4, isClean ? '#54433b' : '#3a2c29')
  p.rect(0, FLOOR_Y, TILE_PX, 9, isClean ? '#9a8873' : '#6b5547').rect(0, FLOOR_Y, TILE_PX, 1, isClean ? '#5d4d41' : '#33241c')
  if (isClean) for (const [x, y] of [[0, 50], [22, 50], [44, 50], [11, 54], [33, 54], [55, 54]]) p.rect(x, y, 1, 4, '#85745f').rect(x + 1, y, 10, 1, '#ae9c86')
  else for (let x = 3; x < TILE_PX; x += 13) p.rect(x, 52, 9, 2, '#7d6655')
  return p.rect(0, ROOM_PX, TILE_PX, 6, '#a08c78').rect(0, ROOM_PX, TILE_PX, 1, '#c9b69c').rect(0, LEVEL_PX - 1, TILE_PX, 1, '#4d4039')
}

/* ---------- where the repairs stop ---------- */

/**
 * On a ruined cell next to a repaired one. The whole cell is painted as a repaired one, then `ruin` covers it but for a torn edge: at dusk day and night are laid one over the other, and a straight limit would show between the two cells.
 * `own` has the bricks that still wait for their plaster, the end of the cornice and the last slabs. `ruin` is pale but in a cellar, which has no `own`.
 * `cell`: the ruined one, 0 or 1 in its tile. `side`: where the repaired one is.
 */
export function paintEdge(bay: EdgeBay, cell: number, side: EdgeSide): { ruin: Pixels; own: Pixels } {
  const [ruin, own] = [new Pixels(CELL_PX, ROOM_PX), new Pixels(CELL_PX, ROOM_PX)]
  const old = cellOf(bay === 'cellar' ? paintOldCellar(false) : paintOldFloor(bay), cell)
  const trim = paintTrim()
  const next = random(311 + EDGE_BAYS.indexOf(bay) * 17 + cell * 5 + EDGE_SIDES.indexOf(side))
  const phase = next() * 6
  let jag = 0
  for (let y = 0; y < ROOM_PX; y++) {
    if (y % 2 === 0) jag = next() * 2.6
    const reach = Math.round(5.5 + Math.sin(y * 0.19 + phase) * 2.6 + Math.sin(y * 0.47 + phase * 2) * 1.4 + jag)
    // Here and there, a few bricks.
    const bricks = reach + Math.max(0, Math.round(Math.sin(y * 0.21 + phase * 3) * 6 + Math.sin(y * 0.5 + phase) * 2 - 1 + (y % 8 < 4 ? 2 : 0)))
    const isTrim = bay !== 'cellar' && (y <= CORNICE_PX || y >= SKIRTING_Y)
    // Slabs of stone end where one of them ends.
    const end = !isTrim ? reach : y < FLOOR_Y ? reach + 1 : y < 53 ? 7 : 11
    for (let away = 0; away < CELL_PX; away++) {
      const x = side === 'left' ? away : CELL_PX - 1 - away
      const under = colorIn(old, x, y)
      if (!under) continue
      const fresh = isTrim && away < end && colorIn(trim, x, y)
      if (fresh) own.dot(x, y, away === end - 1 ? mix(fresh, '#3a2c28', 0.35) : fresh)
      if (away < end) continue
      ruin.dot(x, y, away === end && !isTrim && bay !== 'cellar' ? '#ffffff' : under)
      if (!isTrim && bay !== 'cellar' && away > end && away < bricks) own.dot(x, y, y % 4 === 3 || (x + (y % 8 < 4 ? 0 : 3)) % 7 === 0 ? '#6b3b2c' : y % 8 < 4 ? '#a2583e' : '#b26a4c')
    }
  }
  return { ruin, own }
}
