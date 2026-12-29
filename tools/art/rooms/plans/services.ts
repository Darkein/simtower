import { BRASS, COGNAC, GREEN, IVORY, LINEN, OAK, SAGE, STEEL, TERRACOTTA, YELLOW } from '../../colors.ts'
import { writeDots } from '../../engine.ts'
import { mirrored, onStorey, standInFront, type Designs } from '../design.ts'
import {
  electricCabinet, linen, linenTrolley, lockers, parkedCar, pipe, screenWall, shelves, tank, washingMachine,
} from '../equipment.ts'
import { asFurniture, cabinet, chair, coffeeMachine, cup, deskChair, painting, sofa, table } from '../furniture.ts'
import { domeLamp, lightTube, tableLamp } from '../lamps.ts'
import type { Scene } from '../scene.ts'
import { slabFloor, tiles, woodFloor } from '../surfaces.ts'
import { casementWindow } from '../windows.ts'

/** Painted concrete with a yellow line. */
function serviceWalls(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#b4aea1').rect(0, 0, width, 4, '#8a857a').rect(0, 4, width, 1, '#6f6a61')
  for (let x = 0; x < width; x += 32) {
    pixels.rect(x, 5, 1, 41, '#9c968a').rect(x + 1, 5, 1, 41, '#c3bdb0').dot(x + 8, 12, '#847e73').dot(x + 24, 12, '#847e73')
  }
  pixels.rect(0, 34, width, 12, '#8e887c').rect(0, 33, width, 1, YELLOW.base).rect(0, 46, width, 2, '#5b564e')
  slabFloor(s, '#8f8a80', 40)
}

const tube = (s: Scene, x: number, width: number) => lightTube(s, x, width, 7, 0.75)

const CAR_PAINTS = ['#a83a30', '#e4dac0', '#2f6a50', '#c98a2c', '#6d6860']

/** `cars` lists the bays that are taken. */
function parkingBays(s: Scene, cars: readonly number[]): void {
  const { pixels, seed } = s
  serviceWalls(s)
  for (const x of [0, 43, 86]) {
    pixels.rect(x, 5, 5, 43, '#c6c0b2').rect(x, 5, 1, 43, '#ded8ca').rect(x + 4, 5, 1, 43, '#8a857a').rect(x, 24, 5, 10, YELLOW.base).rect(x, 24, 1, 10, YELLOW.rim)
  }
  for (const x of [4, 47, 90]) pixels.line(x, 49, x - 3, 57, YELLOW.light)
  writeDots(pixels, `P${1 + (seed % 3)}`, 13, 11, '#f3ead0')
  pipe(s, 0, 8, 128, 2, TERRACOTTA)
  tube(s, 8, 34)
  tube(s, 52, 32)
  tube(s, 94, 30)
  for (const bay of cars) parkedCar(s, 5 + bay * 41, 55, CAR_PAINTS[(seed + bay * 2) % CAR_PAINTS.length])
}

/** The number of parked cars follows the occupation of the room: the off states are a car park at rest. */
function parkingWithAFreeBay(s: Scene): void {
  parkingBays(s, s.isEmpty ? [0] : [0, 2])
}

function parkingLeftFree(s: Scene): void {
  parkingBays(s, s.isEmpty ? [2] : [1, 2])
}

function linenRoom(s: Scene): void {
  const { pixels, seed } = s
  serviceWalls(s)
  tiles(s, 0, 14, 48, 32, '#ddd8c6', { tileWidth: 6, tileHeight: 4, joint: 0.3, variety: 0.12 })
  washingMachine(s, 3, 54, !s.isEmpty)
  washingMachine(s, 25, 54, false)
  asFurniture(s, () => pixels.rect(2, 28, 44, 2, OAK.light))
  linen(s, 5, 28, 42, seed)
  shelves(s, 52, 54, 34, 42, (y, board) => linen(s, 54, y, 32, board + seed))
  tube(s, 6, 40)
  tube(s, 70, 50)
  for (const [x, fabric] of [[93, SAGE], [102, IVORY], [111, YELLOW]] as const) {
    pixels.rect(x + 3, 15, 1, 2, BRASS.light).rect(x, 17, 7, 15, fabric.base).rect(x, 17, 1, 15, fabric.rim).rect(x + 6, 18, 1, 14, fabric.dark)
  }
  linenTrolley(s, 96, 56)
  asFurniture(s, () => pixels.rect(124, 14, 1, 41, OAK.light).rect(122, 50, 5, 5, LINEN.base))
}

/** Tools and products instead of linen. */
function broomCupboard(s: Scene): void {
  const { pixels, seed } = s
  serviceWalls(s)
  lockers(s, 3, 54, 3, GREEN)
  shelves(s, 42, 54, 40, 42, (y, board) => {
    for (let i = 0; i < 5; i++) {
      const bottle = [YELLOW, TERRACOTTA, IVORY, SAGE][(i + board + seed) % 4]
      pixels.rect(45 + i * 7, y - 6, 4, 6, bottle.base).rect(45 + i * 7, y - 6, 1, 6, bottle.rim).rect(46 + i * 7, y - 8, 2, 2, STEEL.base)
    }
  })
  for (const [x, length] of [[90, 38], [97, 35], [104, 40]]) {
    pixels.rect(x, 54 - length, 1, length - 6, OAK.light).rect(x - 2, 48, 5, 6, x === 97 ? YELLOW.base : LINEN.base).rect(x - 2, 48, 5, 1, x === 97 ? YELLOW.rim : LINEN.rim)
  }
  tube(s, 6, 40)
  tube(s, 70, 50)
  asFurniture(s, () => pixels.rect(110, 44, 12, 11, YELLOW.base).rect(110, 44, 12, 1, YELLOW.rim).rect(120, 45, 2, 10, YELLOW.dark).line(111, 44, 115, 38, STEEL.base).line(121, 44, 116, 38, STEEL.base))
}

const valve = (s: Scene, x: number, y: number) =>
  asFurniture(s, (pixels) => pixels.ellipse(x, y, 4, 4, '#a33226').ellipse(x, y, 2, 2, TERRACOTTA.dark))

function boilerRoom(s: Scene): void {
  serviceWalls(s)
  pipe(s, 0, 8, 128, 3, YELLOW)
  pipe(s, 0, 13, 92, 3, GREEN)
  pipe(s, 20, 16, 3, 10, GREEN)
  pipe(s, 56, 11, 3, 14, YELLOW)
  pipe(s, 88, 16, 3, 34, GREEN)
  pipe(s, 0, 43, 90, 3, TERRACOTTA)
  tank(s, 8, 55, 28, 34, TERRACOTTA)
  tank(s, 44, 55, 28, 34, SAGE)
  electricCabinet(s, 98, 53, 26, 38)
  valve(s, 89.5, 32)
  tube(s, 16, 42)
  tube(s, 84, 36)
}

/** The lift machinery: a motor, its great wheel and the cables. */
function liftMachinery(s: Scene): void {
  serviceWalls(s)
  pipe(s, 0, 8, 128, 3, YELLOW)
  pipe(s, 74, 11, 3, 12, YELLOW)
  electricCabinet(s, 4, 53, 26, 38)
  tube(s, 6, 36)
  tube(s, 78, 42)
  asFurniture(s, (pixels) => {
    pixels.shade(38, 55, 48, 2, 0.6)
    pixels.rect(38, 47, 46, 8, STEEL.base).rect(38, 47, 46, 1, STEEL.rim).rect(72, 30, 14, 17, SAGE.base).rect(72, 30, 14, 1, SAGE.rim).rect(84, 31, 2, 16, SAGE.dark)
    for (let i = 74; i < 84; i += 3) pixels.rect(i, 33, 1, 11, SAGE.dark)
    pixels.ellipse(56, 33, 15, 15, YELLOW.dark).ellipse(56, 33, 13.5, 13.5, YELLOW.base).ellipse(56, 33, 10, 10, '#5b564e').ellipse(56, 33, 3.5, 3.5, YELLOW.rim)
    pixels.line(56, 24, 56, 42, YELLOW.base, 2).line(47, 33, 65, 33, YELLOW.base, 2).rect(66, 32, 6, 3, STEEL.rim)
    for (const x of [42, 45, 67, 70]) pixels.rect(x, 5, 1, 27, '#4a463f')
  })
  tank(s, 96, 55, 26, 32, TERRACOTTA)
}

const pegBoard = ({ pixels }: Scene, x: number) => {
  pixels.rect(x, 10, 16, 16, OAK.base).rect(x, 10, 16, 1, OAK.rim)
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) pixels.rect(x + 2 + i * 4, 13 + j * 4, 1, 2, BRASS.rim)
}

const deskPhone = (s: Scene, x: number) =>
  asFurniture(s, (pixels) => pixels.rect(x + 26, 36, 9, 2, STEEL.base).rect(x, 34, 5, 4, STEEL.dark).rect(x + 1, 30, 1, 4, STEEL.dark))

function screensAndLockers(s: Scene): void {
  serviceWalls(s)
  screenWall(s, 8, 9, 3, 2)
  lockers(s, 92, 54, 3)
  pegBoard(s, 70)
  tube(s, 70, 46)
  deskChair(s, 58, 55, -1, COGNAC)
  standInFront(s)
  table(s, 6, 57, 44)
  deskPhone(s, 10)
  cup(s, 24, 38)
  tableLamp(s, 18, 38, GREEN)
}

function longDesk(s: Scene): void {
  serviceWalls(s)
  screenWall(s, 46, 9, 4, 2)
  pegBoard(s, 24)
  cabinet(s, 4, 53, 16, 30, SAGE, 2)
  tube(s, 6, 34)
  deskChair(s, 74, 55, 1, COGNAC)
  standInFront(s)
  table(s, 82, 57, 42)
  deskPhone(s, 88)
  cup(s, 104, 38)
  tableLamp(s, 98, 38, GREEN)
}

/** Lockers, a sofa, a table and the coffee machine, in the warm colours that the other service rooms lack. */
function breakRoom(s: Scene): void {
  const { pixels, width, isBasement } = s
  pixels.rect(0, 0, width, 48, '#dcc79c').rect(0, 0, width, 3, '#8a857a').rect(0, 33, width, 1, IVORY.base).rect(0, 34, width, 12, '#7f9a80').rect(0, 46, width, 2, '#5b564e')
  woodFloor(s, '#a5794f')
  if (isBasement) painting(s, 78, 10, 23, 18, 6)
  else casementWindow(s, 79, 21)
  // What people pin up, above the sofa.
  pixels.rect(40, 13, 15, 13, OAK.dark).rect(41, 14, 13, 11, OAK.rim).rect(42, 15, 4, 5, IVORY.rim).rect(48, 15, 5, 3, YELLOW.base).rect(43, 21, 5, 3, TERRACOTTA.base).rect(50, 20, 3, 4, IVORY.rim)
  tube(s, 6, 56)
  domeLamp(s, 89, 9, TERRACOTTA)
  lockers(s, 2, 54, 2, SAGE)
  sofa(s, 27, 56, 42, TERRACOTTA)
  cabinet(s, 108, 54, 19, 21, OAK, 2)
  coffeeMachine(s, 110, 33)
  chair(s, 76, 55, 1, OAK)
  chair(s, 102, 55, -1, OAK)
  standInFront(s)
  table(s, 79, 57, 21)
  cup(s, 83, 38)
  cup(s, 93, 38)
}

/** Provisional: bare concrete on two floors, with tanks and a pipe for the coolings. */
function machineRoom(s: Scene): void {
  for (const storey of [0, 1]) {
    onStorey(s, storey, () => {
      serviceWalls(s)
      pipe(s, 0, 8, s.width, 3, SAGE)
      for (let x = 14; x < s.width - 40; x += 62) {
        tank(s, x, 55, 34, 34, SAGE)
        tube(s, x, 34)
      }
    })
  }
}

function bareConcrete(s: Scene): void {
  for (const storey of [0, 1]) {
    onStorey(s, storey, () => {
      serviceWalls(s)
      for (let x = 20; x < s.width; x += 88) s.pixels.rect(x, 0, 28, 58, '#a29c8f').rect(x, 0, 2, 58, '#c3bdb0').rect(x + 26, 0, 2, 58, '#6f6a61')
      tube(s, 56, 40)
    })
  }
}

const COLD_WHITE = [0.98, 0.98, 0.82] as const

export const SERVICES: Designs = {
  parking: { lampColor: COLD_WHITE, schemes: 3, levels: 'basement', plans: [parkingWithAFreeBay, parkingLeftFree] },
  cooling: { lampColor: COLD_WHITE, levels: 'basement', plans: [machineRoom] },
  foundation: { lampColor: COLD_WHITE, levels: 'basement', plans: [bareConcrete] },
  janitor: { lampColor: COLD_WHITE, levels: 'both', plans: [linenRoom, broomCupboard] },
  technical: { lampColor: COLD_WHITE, levels: 'both', plans: [boilerRoom, liftMachinery] },
  breakRoom: { lampColor: [1, 0.88, 0.64], levels: 'both', plans: [breakRoom, mirrored(breakRoom)] },
  security: { lampColor: COLD_WHITE, levels: 'both', plans: [screensAndLockers, longDesk] },
}
