import {
  BURGUNDY, CELADON, COGNAC, GREEN, IVORY, OAK, OCHRE, PETROL, RED, SAGE, TERRACOTTA, WALNUT, tones, type Color,
} from '../../colors.ts'
import { standInFront, type Designs } from '../design.ts'
import {
  armchair, asFurniture, bedFromSide, bookcase, books, brushPots, cabinet, canvases, chair, cup, cushion, deskChair, easel, kitchen, laptop, painting,
  plant, plate, rug, sofa, stool, table, vase,
} from '../furniture.ts'
import { candle, domeLamp, floorLamp, lightTube, paperLantern, tableLamp, wallLamp } from '../lamps.ts'
import { statue } from '../equipment.ts'
import type { Scene } from '../scene.ts'
import { cornice, paintWall, skirting, slabFloor, tiles, woodFloor } from '../surfaces.ts'
import { bayWindow, casementWindow, studioWindow } from '../windows.ts'

interface Wallpaper {
  wall: Color
  pattern: Color
  floor: Color
}

export const WALLPAPERS: readonly Wallpaper[] = [
  { wall: '#cf9a45', pattern: '#c08a35', floor: '#96602f' },
  { wall: '#c2694a', pattern: '#b15a3d', floor: '#a8743f' },
  { wall: '#b9a65c', pattern: '#a8954c', floor: '#8a5632' },
  { wall: '#d08d6e', pattern: '#c27c5e', floor: '#a06a3a' },
  { wall: '#c98a52', pattern: '#d99c62', floor: '#7d4c2c' },
]

export const pick = <T>(s: Scene, choices: readonly T[]): T => choices[s.seed % choices.length]

export function homeWalls(s: Scene, paper = pick(s, WALLPAPERS)): void {
  paintWall(s, paper.wall)
  for (let x = 3; x < s.width; x += 7) s.pixels.rect(x, 3, 2, 42, paper.pattern)
  cornice(s, '#efe3c8')
  skirting(s, '#efe3c8')
  woodFloor(s, paper.floor, 12)
}

function openKitchen(s: Scene): void {
  homeWalls(s)
  casementWindow(s, 10, 26)
  kitchen(s, 78, 54, 48, pick(s, [GREEN, PETROL, SAGE]))
  domeLamp(s, 57, 10, RED)
  chair(s, 40, 55, 1, WALNUT, OCHRE)
  chair(s, 74, 55, -1, WALNUT, OCHRE)
  standInFront(s)
  table(s, 46, 57, 23)
  vase(s, 58, 38, TERRACOTTA)
  plate(s, 49, 38)
}

function sofaAndBooks(s: Scene): void {
  homeWalls(s)
  painting(s, 12, 8, 30, 15, s.seed)
  casementWindow(s, 64, 26)
  bookcase(s, 102, 51, 24, 43)
  rug(s, 4, 92, tones(pick(s, ['#a8322e', '#2c6049', '#5a2f4a'])))
  sofa(s, 5, 55, 46, pick(s, [PETROL, BURGUNDY, GREEN]))
  cushion(s, 40, 43, OCHRE)
  floorLamp(s, 57, 54)
  armchair(s, 92, 56, -1, COGNAC)
  standInFront(s)
  table(s, 62, 58, 16, { height: 9, top: WALNUT })
  cup(s, 67, 49)
}

function studentRoom(s: Scene): void {
  homeWalls(s)
  s.pixels.rect(6, 13, 30, 1, OAK.rim).rect(6, 14, 30, 1, OAK.dark)
  books(s, 8, 13, 24, 8)
  painting(s, 14, 19, 12, 12, s.seed + 2)
  casementWindow(s, 50, 24)
  painting(s, 88, 8, 13, 17, s.seed + 5)
  painting(s, 106, 11, 15, 12, s.seed + 3)
  bedFromSide(s, 3, 55, 42, { head: 'left', frame: OAK, throwColor: pick(s, [PETROL, TERRACOTTA, RED]) })
  deskChair(s, 112, 55, -1, RED)
  wallLamp(s, 38, 20)
  standInFront(s)
  table(s, 78, 57, 28)
  tableLamp(s, 84, 38, RED)
  laptop(s, 104, 38, -1)
  cup(s, 92, 38)
}

function supperUnderTheLantern(s: Scene): void {
  homeWalls(s)
  cabinet(s, 4, 53, 30, 20)
  painting(s, 8, 9, 22, 14, s.seed + 6)
  tableLamp(s, 26, 33)
  vase(s, 8, 33, CELADON)
  casementWindow(s, 52, 32)
  paperLantern(s, 68, 9)
  plant(s, 118, 55, 40, 'palm')
  painting(s, 100, 11, 12, 15, s.seed + 1)
  chair(s, 50, 55, 1, OAK, RED)
  chair(s, 86, 55, -1, OAK, RED)
  standInFront(s)
  table(s, 56, 57, 25, { legStyle: 'cloth' })
  plate(s, 58, 38)
  plate(s, 72, 38)
  asFurniture(s, (pixels) => pixels.rect(66, 33, 2, 5, GREEN.base).rect(66, 31, 1, 2, GREEN.light).rect(69, 35, 1, 3, IVORY.rim))
  candle(s, 70, 36)
}

function windowSeat(s: Scene): void {
  homeWalls(s)
  bayWindow(s, 40, 48, pick(s, [GREEN, RED, PETROL]))
  bookcase(s, 4, 51, 25, 43)
  rug(s, 34, 80, tones('#b5482f'))
  floorLamp(s, 96, 54)
  armchair(s, 111, 56, -1, GREEN)
  painting(s, 104, 9, 18, 14, s.seed + 4)
  cushion(s, 41, 37, OCHRE)
}

/* ---------- studios ---------- */

const SPILLS = ['#c0392b', '#d99a26', '#2f7d62', '#2a5f9e', '#e9e0cc', '#7d3a6b', '#d9683a']

/** White bricks and a floor stained with paint. */
function studioWalls(s: Scene): void {
  const { pixels, width, random } = s
  tiles(s, 0, 2, width, 46, '#d9d2c4', { tileWidth: 8, tileHeight: 4, joint: 0.22, variety: 0.24 })
  pixels.rect(0, 0, width, 3, '#4a4540').rect(0, 45, width, 3, '#8f8778')
  slabFloor(s, '#93897a', 40)
  for (let i = 0; i < width / 3.4; i++) {
    const x = random() * width
    const y = 50 + Math.floor(random() * 7)
    pixels.rect(x, y, 1 + Math.floor(random() * 4), 1, SPILLS[Math.floor(random() * SPILLS.length)])
  }
}

/** The second row of tubes is for the evenings when somebody works. */
const workLight = (s: Scene, x: number, width: number, strength = 0.8) => {
  if (!s.isEmpty) lightTube(s, x, width, 2, strength)
}

function easelStudio(s: Scene): void {
  studioWalls(s)
  studioWindow(s, 7, 63)
  lightTube(s, 76, 46, 6, 1)
  workLight(s, 14, 46)
  canvases(s, 106, 55)
  table(s, 78, 54, 22)
  brushPots(s, 80, 35, 18)
  easel(s, 48, 56, s.seed)
}

function sculptureStudio(s: Scene): void {
  studioWalls(s)
  studioWindow(s, 62, 54)
  bookcase(s, 5, 51, 28, 40)
  lightTube(s, 10, 42, 4, 1)
  workLight(s, 66, 46)
  canvases(s, 106, 55)
  statue(s, 70, 56)
}

function largeCanvas(s: Scene): void {
  studioWalls(s)
  studioWindow(s, 7, 36)
  painting(s, 54, 7, 54, 35, pick(s, [4, 1, 2, 7]))
  lightTube(s, 56, 50, 3, 1)
  workLight(s, 10, 30, 0.7)
  table(s, 108, 55, 17)
  brushPots(s, 109, 36, 15)
  stool(s, 47, 56, 13)
}

export const HOMES: Designs = {
  apartment: { lampColor: [1, 0.82, 0.54], schemes: 5, levels: 'above', plans: [openKitchen, sofaAndBooks, studentRoom, supperUnderTheLantern, windowSeat] },
  studio: { lampColor: [1, 0.97, 0.9], schemes: 2, levels: 'above', plans: [easelStudio, sculptureStudio, largeCanvas] },
}
