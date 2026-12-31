import { random } from '../engine.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'
import { noise } from './terrain.ts'

/**
 * What the town stands on, for the views from far away: a town of the Romans, the tunnels of the first monks and a forgotten cistern.
 * Everything stays close to the colour of the rock, darker than any room.
 */

const [WIDTH, HEIGHT] = [1400, 344]
type Edge = (x: number, y: number) => number

/** A cave with an uneven roof and a flat floor. */
function hollow(p: InkPixels, left: number, top: number, width: number, height: number, edge: Edge, bend = 6): void {
  for (let x = left; x < left + width; x++) {
    const side = Math.min(1, (x - left + 1) / 26, (left + width - x) / 26)
    const roof = top + (1 - Math.sqrt(side)) * height * 0.7 + edge(x, top) * bend
    p.rect(x, roof, 1, top + height - roof, 'hollow').rect(x, roof, 1, 2, 'abyss')
  }
  p.rect(left + 3, top + height, width - 6, 2, 'ruinLight').rect(left + 3, top + height + 2, width - 6, 1, 'tufaDark')
}

/** Brick arches of a covered street, half full of earth. */
function buriedArcade(p: InkPixels, left: number, floor: number, count: number, next: () => number): void {
  const [step, height] = [50, 58]
  p.rect(left - 6, floor - height - 10, count * step + 12, height + 10, 'ruinBrick').rect(left - 6, floor - height - 10, count * step + 12, 2, 'ruinLight')
  for (let y = floor - height - 5; y < floor; y += 5) for (let x = left - 6 + ((y / 5) % 2) * 5; x < left + count * step; x += 11) p.rect(x, y, 6, 1, 'hollow')
  for (let arch = 0; arch < count; arch++) {
    const x = left + arch * step
    p.ellipse(x + 23, floor - 34, 22, 23, 'ruinLight').ellipse(x + 23, floor - 33, 19, 20, 'hollow').rect(x + 4, floor - 34, 38, 34, 'hollow').rect(x + 2, floor - 34, 2, 34, 'ruinLight')
    p.ellipse(x + 25, floor - 31, 15, 16, 'abyss').rect(x + 10, floor - 32, 31, 32, 'abyss')
    const fill = 5 + next() * 18
    for (let column = 0; column < 38; column++) {
      const up = fill * (0.55 + 0.45 * Math.sin(column / 9 + arch * 2)) + next() * 1.5
      p.rect(x + 4 + column, floor - up, 1, up, 'tufaDark').rect(x + 4 + column, floor - up, 1, 1, 'tufa')
    }
  }
}

function column(p: InkPixels, x: number, floor: number, height: number, isBroken: boolean): void {
  p.rect(x - 2, floor - 4, 14, 4, 'ruin').rect(x - 2, floor - 4, 14, 1, 'ruinLight')
  p.rect(x, floor - height, 10, height - 4, 'ruin').rect(x, floor - height, 2, height - 4, 'ruinLight').rect(x + 7, floor - height, 3, height - 4, 'ruinShade').rect(x + 4, floor - height, 1, height - 4, 'ruinShade')
  if (isBroken) p.polygon([[x, floor - height - 5], [x + 4, floor - height - 1], [x + 10, floor - height - 7], [x + 10, floor - height], [x, floor - height]], 'ruin')
  else p.rect(x - 2, floor - height - 3, 14, 3, 'ruinLight').rect(x - 3, floor - height - 6, 16, 3, 'ruin').ellipse(x - 1, floor - height - 1, 2, 2, 'ruinShade').ellipse(x + 11, floor - height - 1, 2, 2, 'ruinShade')
}

/** What is left of a temple: columns, some of them broken, under a piece of their pediment. */
function temple(p: InkPixels, left: number, floor: number): void {
  for (let step = 0; step < 3; step++) p.rect(left - 14 + step * 5, floor - 3 - step * 3, 214 - step * 10, 3, 'ruin').rect(left - 14 + step * 5, floor - 3 - step * 3, 214 - step * 10, 1, 'ruinLight')
  for (const [x, height, isBroken] of [[4, 48, false], [34, 48, false], [64, 48, false], [94, 26, true], [124, 38, true], [168, 14, true]] as const) column(p, left + x, floor - 9, height, isBroken)
  p.rect(left - 2, floor - 69, 86, 6, 'ruin').rect(left - 2, floor - 69, 86, 1, 'ruinLight').rect(left - 2, floor - 64, 86, 1, 'ruinShade')
  for (let x = left + 2; x < left + 80; x += 9) p.rect(x, floor - 67, 4, 3, 'ruinShade')
  p.polygon([[left - 4, floor - 69], [left + 40, floor - 82], [left + 74, floor - 72], [left + 78, floor - 69]], 'ruin').line(left - 4, floor - 70, left + 40, floor - 83, 'ruinLight')
  p.rect(left + 140, floor - 14, 20, 5, 'ruin').rect(left + 140, floor - 14, 20, 1, 'ruinLight')
}

/** A dining room: red walls with garlands, and the sea on its floor. */
function paintedRoom(p: InkPixels, left: number, floor: number): void {
  p.rect(left, floor - 50, 190, 50, 'pompeii').rect(left, floor - 50, 190, 3, 'ruinShade').rect(left, floor - 12, 190, 10, 'hollow').rect(left, floor - 13, 190, 1, 'ruinGold')
  for (let panel = 0; panel < 5; panel++) {
    const x = left + 6 + panel * 37
    p.rect(x, floor - 44, 30, 28, 'ruinBrick').outline(x, floor - 44, 30, 28, 'ruinGold')
    if (panel % 2) p.ellipse(x + 15, floor - 30, 5, 5, 'ruinShade').ellipse(x + 15, floor - 32, 2, 3, 'ruinLight').rect(x + 13, floor - 29, 5, 7, 'ruinLight')
    else for (let leaf = 0; leaf < 9; leaf++) p.rect(x + 3 + leaf * 3, floor - 40 + Math.round(4 * Math.sin((leaf / 8) * Math.PI)), 2, 2, leaf % 3 ? 'ruinShade' : 'ruinGold')
  }
  for (let x = 0; x < 190; x += 4) p.rect(left + x, floor - 2, 2, 2, x % 12 === 0 ? 'ruinGold' : 'ruinLight').rect(left + x + 2, floor - 2, 2, 2, 'pool1')
  p.polygon([[left + 150, floor - 52], [left + 192, floor - 52], [left + 192, floor], [left + 176, floor - 6], [left + 166, floor - 26]], 'tufaDark').polygon([[left + 128, floor], [left + 158, floor - 12], [left + 192, floor - 20], [left + 192, floor]], 'tufa')
}

function amphora(p: InkPixels, x: number, foot: number, isFlipped = false): void {
  const side = isFlipped ? -1 : 1
  p.ellipse(x, foot - 11, 5, 7, 'jar').polygon([[x - 4, foot - 8], [x + 4, foot - 8], [x + 1, foot], [x - 1, foot]], 'jar').rect(x - 2, foot - 22, 4, 6, 'jar').rect(x - 3, foot - 23, 6, 2, 'jarLight')
  p.rect(x - 4, foot - 14, 1, 6, 'jarLight').rect(x + side * 2, foot - 13, 2, 7, 'ruinShade').line(x - 3, foot - 20, x - 5, foot - 15, 'ruinShade').line(x + 2, foot - 20, x + 4, foot - 15, 'ruinShade')
}

function cellarOfJars(p: InkPixels, left: number, floor: number, next: () => number): void {
  for (const [row, count, shift] of [[1, 15, 9], [0, 16, 0]]) for (let jar = 0; jar < count; jar++) if (next() < 0.9) amphora(p, left + shift + jar * 17, floor - row * 15, next() < 0.5)
  p.rect(left - 10, floor - 1, 290, 1, 'ruinShade')
}

/** The hands of the first monks: a tunnel, its niches, and here and there an oil lamp that still burns. */
function tunnel(p: InkPixels, left: number, floor: number, width: number, edge: Edge): void {
  hollow(p, left, floor - 48, width, 48, edge, 4)
  for (let x = left + 34; x < left + width - 50; x += 46) {
    if ((x - left - 34) % 184 === 138) {
      p.ellipse(x + 15, floor - 24, 12, 12, 'ruinShade').rect(x + 3, floor - 24, 24, 24, 'ruinShade').ellipse(x + 15, floor - 22, 10, 11, 'abyss').rect(x + 5, floor - 23, 20, 23, 'abyss')
      continue
    }
    for (const y of [floor - 34, floor - 20]) p.rect(x, y, 32, 9, 'abyss').rect(x, y + 9, 32, 1, 'ruinShade').rect(x, y - 1, 32, 1, 'abyss')
  }
}

function oilLamp(p: InkPixels, x: number, foot: number): void {
  const isAir = [p.inks.get('hollow'), p.inks.get('abyss')]
  for (let y = foot - 26; y < foot; y++) for (let column = x - 30; column < x + 31; column++) {
    const away = Math.hypot((column - x) / 30, (y - foot + 6) / 22)
    if (away < 1 && isAir.includes(p.data[y * p.width + column])) p.dot(column, y, away < 0.5 ? 'lampAura' : 'lampHaze')
  }
  p.rect(x - 3, foot - 2, 7, 2, 'jarLight').rect(x, foot - 6, 2, 4, 'flame').rect(x, foot - 7, 1, 1, 'flame')
}

const CISTERN = { left: 420, width: 640, floor: 330, water: 28 }

/** A cistern as large as a church, its columns doubled by black water. */
function cistern(p: InkPixels, edge: Edge): void {
  const { left, width, floor, water } = CISTERN
  const surface = floor - water
  hollow(p, left, floor - 112, width, 112, edge, 5)
  const step = 64
  for (let x = left + 34; x + step < left + width - 10; x += step) {
    p.ellipse(x + step / 2, floor - 74, step / 2 + 2, 24, 'ruinShade').ellipse(x + step / 2, floor - 72, step / 2 - 5, 21, 'hollow').rect(x + 5, floor - 74, step - 10, 74 - water, 'hollow')
    p.ellipse(x + step / 2 + 3, floor - 68, step / 2 - 14, 17, 'abyss').rect(x + 17, floor - 70, step - 28, 70 - water, 'abyss')
  }
  for (let x = left + 34; x < left + width - 10; x += step) {
    p.rect(x - 6, floor - 78, 12, 5, 'ruin').rect(x - 6, floor - 78, 12, 1, 'ruinLight').rect(x - 4, floor - 73, 8, 73 - water, 'ruin').rect(x - 4, floor - 73, 2, 73 - water, 'ruinLight').rect(x + 2, floor - 73, 2, 73 - water, 'ruinShade')
  }
  p.rect(left + 4, surface, width - 8, water, 'pool0')
  for (let x = left + 34; x < left + width - 10; x += step) for (let row = 0; row < water; row += 2) p.rect(x - 4 + Math.round(1.5 * Math.sin(row)), surface + row, 7, 1, 'pool1')
  const next = random(238)
  for (let ripple = 0; ripple < 70; ripple++) p.rect(left + 12 + next() * (width - 60), surface + 1 + next() ** 1.5 * (water - 3), 8 + next() * 24, 1, `ripple${ripple % 3}`)
  p.rect(left + 4, surface, width - 8, 1, 'pool1')
  /* A boat that nobody came back for. */
  const boat = left + 238
  p.polygon([[boat, surface - 5], [boat + 42, surface - 5], [boat + 36, surface + 2], [boat + 6, surface + 2]], 'ruinShade').rect(boat, surface - 6, 43, 1, 'jarLight').line(boat + 26, surface - 5, boat + 47, surface - 12, 'jar')
  oilLamp(p, boat + 6, surface - 5)
  p.polygon([[boat, surface - 5], [boat + 14, surface - 5], [boat + 14, surface], [boat + 4, surface]], 'ruinShade').rect(boat, surface - 6, 14, 1, 'jarLight')
}

export function paintUndertown(picture: NewPicture): Pictures {
  const p = picture(WIDTH, HEIGHT)
  const next = random(231)
  const [edge, bed, grain] = [noise(232, WIDTH, 13, 9), noise(233, WIDTH, 120, 34), noise(234, WIDTH, 26, 5)]
  for (let x = 0; x < WIDTH; x++) {
    const top = Math.round(8 + edge(x, 3) * 5 + bed(x, 9) * 5)
    for (let y = top; y < HEIGHT; y++) {
      const layer = bed(x, y) + grain(x, y) * 0.5
      const isDeep = y > 236 + bed(x, 60) * 14
      p.dot(x, y, layer > 0.5 ? (isDeep ? 'tufaDark' : 'tufaLight') : layer < -0.42 ? (isDeep ? 'abyss' : 'tufaDark') : isDeep ? 'tufaDeep' : 'tufa')
    }
  }
  hollow(p, 14, 16, 434, 76, edge)
  buriedArcade(p, 36, 92, 8, next)
  hollow(p, 476, 6, 236, 86, edge)
  temple(p, 494, 92)
  hollow(p, 744, 28, 226, 64, edge)
  paintedRoom(p, 762, 92)
  hollow(p, 1004, 34, 330, 58, edge)
  cellarOfJars(p, 1034, 92, next)
  for (const [left, width] of [[60, 620], [742, 600]]) {
    tunnel(p, left, 168, width, edge)
    for (let x = left + 26; x < left + width - 20; x += 184) oilLamp(p, x, 168)
  }
  /* A stair from the tunnels up to the street of the Romans. */
  for (let step = 0; step < 12; step++) p.rect(690 + step * 5, 162 - step * 6, 12, 10, 'hollow').rect(690 + step * 5, 170 - step * 6, 7, 1, 'ruinLight')
  p.rect(676, 134, 22, 34, 'hollow').rect(676, 168, 70, 2, 'ruinLight')
  cistern(p, edge)
  /* Drops of stone in a cave of the river, on each side of the cistern. */
  for (const [left, width] of [[40, 300], [1120, 240]]) {
    hollow(p, left, 236, width, 70, edge, 9)
    for (let x = left + 26; x < left + width - 26; x += 7 + next() * 13) {
      const drop = 6 + next() * 22
      p.polygon([[x - 3, 240], [x + 4, 240], [x + 0.5, 244 + drop]], 'tufaDeep').rect(x, 243, 1, drop * 0.7, 'ruinShade')
      if (next() < 0.4) p.polygon([[x - 5, 306], [x + 1, 306 - drop * 0.7], [x + 6, 306]], 'tufaDeep')
    }
    p.rect(left + 8, 300, width - 16, 6, 'pool0').rect(left + 8, 300, width - 16, 1, 'pool1')
    for (let ripple = 0; ripple < 14; ripple++) p.rect(left + 14 + next() * (width - 60), 301 + next() * 4, 10 + next() * 20, 1, `ripple${ripple % 3}`)
  }
  for (let x = 0; x < WIDTH; x++) p.rect(x, 336 + edge(x, 40) * 6, 1, 20, 'abyss')
  return { undertown: p }
}
