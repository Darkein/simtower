import { BRASS, IVORY, LINEN, OAK, OCHRE, PETROL, PLUM, RED, SAGE, STEEL, TERRACOTTA, mix, tones, type Tones } from '../../colors.ts'
import { standInFront, type Designs } from '../design.ts'
import { lockers } from '../equipment.ts'
import { asFurniture, cup, stool, table } from '../furniture.ts'
import { bulb, glow, shine } from '../lamps.ts'
import type { Scene } from '../scene.ts'
import { cornice, paintWall, skirting, woodFloor } from '../surfaces.ts'
import { casementWindow } from '../windows.ts'

const WALLS = [
  { wall: '#e9dcbc', band: '#1f6a66', bunk: OAK },
  { wall: '#e6cfa4', band: '#b4503c', bunk: tones('#5f6f68') },
]
const BLANKETS = [OCHRE, PETROL, TERRACOTTA, PLUM, SAGE]

const lookOf = (s: Scene) => WALLS[s.seed % WALLS.length]

/** Plaster above a painted band, and small bulbs on a wire. */
function hostelWalls(s: Scene): void {
  const { pixels, width } = s
  const { wall, band } = lookOf(s)
  paintWall(s, wall)
  pixels.rect(0, 30, width, 16, band).rect(0, 29, width, 1, mix(band, '#fff0d4', 0.5))
  cornice(s, '#f3ead2')
  skirting(s, '#f3ead2')
  woodFloor(s, '#b98a58', 13)
}

function bulbString(s: Scene): void {
  for (let i = 0; i < s.width; i++) s.pixels.dot(i, 4 + Math.round(3 * Math.sin(((i % 24) / 24) * Math.PI)), STEEL.base)
  for (let x = 12; x < s.width; x += 24) {
    shine(s, (pixels) => pixels.rect(x - 1, 8, 3, 3, bulb(s)))
    glow(s, x, 12, 34, 46, { strength: 0.6 })
  }
}

const blanketAt = (s: Scene, bed: number): Tones => BLANKETS[(s.seed + bed * 3) % BLANKETS.length]

/** The top of each mattress, and the edge of each sheet: the sleepers of spots.ts lie there. */
const SIDE_BUNK_TIERS = [45, 24]
const FRONT_BUNK_TIERS = [42, 20]

/** Two beds one over the other, seen from the side. */
function bunkFromSide(s: Scene, x: number, firstBed: number, frame: Tones, head: 'left' | 'right'): void {
  const width = 46
  const at = (offset: number, length: number) => (head === 'left' ? x + offset : x + width - offset - length)
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, 54, width + 1, 2, 0.6)
    SIDE_BUNK_TIERS.forEach((top, tier) => {
      const blanket = blanketAt(s, firstBed + tier)
      const part = (offset: number, y: number, length: number, height: number, color: string) => pixels.rect(at(offset, length), top + y, length, height, color)
      part(1, 4, width - 2, 3, frame.base)
      part(1, 4, width - 2, 1, frame.light)
      part(1, 7, width - 2, 1, frame.deep)
      part(2, 0, width - 4, 4, IVORY.base)
      part(2, 0, width - 4, 1, IVORY.rim)
      part(3, -3, 9, 3, IVORY.light)
      part(3, -3, 9, 1, IVORY.rim)
      part(14, -1, width - 17, 5, blanket.base)
      part(14, -1, width - 17, 1, blanket.light)
      part(14, -1, 3, 4, LINEN.light)
      pixels.shade(x + 2, top + 8, width - 4, 3, 0.8)
    })
    for (const post of [x, x + width - 2]) pixels.rect(post, 12, 2, 43, frame.base).rect(post, 12, 1, 43, frame.rim).rect(post, 12, 2, 1, frame.rim)
    pixels.rect(at(1, width - 14), 18, width - 14, 1, frame.light)
    // The ladder, at the feet.
    const ladder = at(width - 11, 7)
    pixels.rect(ladder, 16, 1, 40, frame.light).rect(ladder + 6, 16, 1, 40, frame.dark)
    for (let y = 21; y < 54; y += 6) pixels.rect(ladder, y, 7, 1, frame.rim)
  })
}

/** The same, seen from the foot. */
export function bunkFromFront(s: Scene, x: number, firstBed: number, frame: Tones): void {
  const width = 24
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, 54, width + 1, 2, 0.6)
    FRONT_BUNK_TIERS.forEach((edge, tier) => {
      const blanket = blanketAt(s, firstBed + tier)
      pixels.rect(x + 2, edge - 10, width - 4, 10, mix(frame.base, frame.dark, 0.5)).rect(x + 2, edge - 10, width - 4, 1, frame.light)
      pixels.rect(x + 5, edge - 6, width - 10, 6, IVORY.light).rect(x + 5, edge - 6, width - 10, 1, IVORY.rim)
      pixels.rect(x + 2, edge, width - 4, 3, IVORY.base).rect(x + 2, edge, width - 4, 1, IVORY.rim)
      pixels.rect(x + 2, edge + 2, width - 4, 6, blanket.base).rect(x + 2, edge + 2, width - 4, 1, blanket.rim).rect(x + width - 6, edge + 3, 1, 5, blanket.dark)
      pixels.rect(x + 1, edge + 8, width - 2, 2, frame.base).rect(x + 1, edge + 8, width - 2, 1, frame.light).rect(x + 1, edge + 10, width - 2, 1, frame.deep)
    })
    for (const post of [x, x + width - 2]) pixels.rect(post, 7, 2, 48, frame.base).rect(post, 7, 1, 48, frame.rim).rect(post, 7, 2, 1, frame.rim)
  })
}

/** Left on the floor when somebody is there. */
function backpack(s: Scene, x: number, y: number, cloth: Tones): void {
  if (s.isEmpty) return
  asFurniture(s, (pixels) => {
    pixels.rect(x + 1, y - 13, 8, 1, cloth.light).rect(x, y - 12, 10, 12, cloth.base).rect(x, y - 12, 1, 12, cloth.light).rect(x + 9, y - 11, 1, 11, cloth.dark)
    pixels.rect(x + 2, y - 6, 6, 5, cloth.dark).rect(x + 2, y - 6, 6, 1, cloth.rim).rect(x + 1, y - 15, 8, 2, OCHRE.base).rect(x + 1, y - 15, 8, 1, OCHRE.rim)
    pixels.rect(x + 4, y - 9, 2, 1, BRASS.rim)
  })
}

/** A low table under the window, between two stools. */
function commonTable(s: Scene, x: number): void {
  stool(s, x - 5, 56, 14, RED)
  stool(s, x + 29, 56, 14, RED)
  standInFront(s)
  table(s, x, 57, 24, { height: 17, top: OAK })
  cup(s, x + 5, 40)
  cup(s, x + 16, 40)
}

function bunksAroundTheWindow(s: Scene): void {
  const { bunk } = lookOf(s)
  hostelWalls(s)
  bulbString(s)
  casementWindow(s, 113, 22)
  bunkFromSide(s, 2, 0, bunk, 'left')
  bunkFromFront(s, 51, 2, bunk)
  bunkFromFront(s, 77, 4, bunk)
  bunkFromFront(s, 149, 6, bunk)
  bunkFromSide(s, 176, 8, bunk, 'right')
  commonTable(s, 112)
  backpack(s, 46, 57, TERRACOTTA)
  backpack(s, 169, 57, OCHRE)
}

function lockersAndTable(s: Scene): void {
  const { band, bunk } = lookOf(s)
  hostelWalls(s)
  bulbString(s)
  bunkFromFront(s, 2, 0, bunk)
  bunkFromFront(s, 28, 2, bunk)
  bunkFromFront(s, 54, 4, bunk)
  casementWindow(s, 91, 22)
  lockers(s, 122, 53, 2, tones(band))
  bunkFromFront(s, 150, 6, bunk)
  bunkFromSide(s, 176, 8, bunk, 'right')
  commonTable(s, 90)
  backpack(s, 23, 57, PETROL)
  backpack(s, 143, 57, OCHRE)
}

export const HOSTEL: Designs = {
  hostel: { lampColor: [1, 0.86, 0.6], schemes: 2, levels: 'above', plans: [bunksAroundTheWindow, lockersAndTable] },
}
