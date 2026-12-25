/** Paints the icon of the installed game in public/icons: a lit tower at night. Usage: npm run icons */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mix, seeThrough, type Color } from './colors.ts'
import { Pixels } from './engine.ts'
import { encodePng } from './png.ts'

const FOLDER = join(import.meta.dirname, '../../public/icons')
const ROOM = { width: 9, height: 7 }
const SHAFT_WIDTH = 5
const SLAB = 1
const WALL = 2
const GROUND = 3

const SKY_TOP = '#0c1626'
const SKY_LOW = '#2f5068'
const FRAME = '#e2c493'
const FRAME_SHADE = '#6b4527'
const SHAFT = '#1c110b'

interface RoomLook {
  wall: Color
  floor: Color
  people: Color[]
}
const ROOMS: Record<string, RoomLook> = {
  red: { wall: '#d2452f', floor: '#7c1f1c', people: ['#ffe6b0'] },
  amber: { wall: '#f7b84a', floor: '#a4622a', people: ['#3a1a2c', '#1f6a66'] },
  green: { wall: '#3f9470', floor: '#1f4d3a', people: ['#ffd894'] },
  cream: { wall: '#ffe3a3', floor: '#c08a4a', people: ['#8a2836'] },
  plum: { wall: '#96467a', floor: '#4e2141', people: ['#ffd894'] },
  dark: { wall: '#2b2734', floor: '#1b1820', people: [] },
}
/** From the top floor down; a wider or taller tower repeats them. */
const PLAN = [
  ['amber', 'red', 'cream'],
  ['green', 'cream', 'dark'],
  ['cream', 'plum', 'amber'],
  ['red', 'amber', 'green'],
  ['plum', 'dark', 'cream'],
  ['amber', 'green', 'red'],
]
/** The floor where the lift stands, from the top. */
const CAR_FLOOR = 2

interface IconShape {
  grid: number
  columns: number
  floors: number
  /** Transparent corners, for the systems that show the icon as it is. */
  cornerRadius: number
}

function paintSky(icon: Pixels): void {
  const { width: size, height } = icon
  const steps = 8
  for (let y = 0; y < height; y++) icon.rect(0, y, size, 1, mix(SKY_TOP, SKY_LOW, Math.floor((y / height) * steps) / (steps - 1)))
  for (const [x, y] of [[0.12, 0.14], [0.3, 0.07], [0.2, 0.32], [0.88, 0.36], [0.68, 0.08]]) icon.dot(x * size, y * size, '#f6e6c2')
  const roofs = [0.62, 0.7, 0.55, 0.74, 0.66, 0.58, 0.72, 0.6]
  const width = Math.ceil(size / roofs.length)
  roofs.forEach((top, index) => {
    const y = Math.round(top * size)
    icon.rect(index * width, y, width, size - y, index % 2 ? '#16283a' : '#1b3146')
    for (let row = y + 2; row < size - GROUND - 1; row += 4) if ((row + index) % 3 !== 0) icon.dot(index * width + 1 + (row % 3), row, '#c98d3f')
  })
}

/** `y` is the ceiling of the room. */
function paintPerson(icon: Pixels, x: number, y: number, clothes: Color): void {
  icon.rect(x, y + 1, 2, 1, '#4a2415').rect(x, y + 2, 2, 1, '#e9a878').rect(x, y + 3, 2, 3, clothes)
}

function paintRoom(icon: Pixels, x: number, y: number, name: string): void {
  const { wall, floor, people } = ROOMS[name]
  const { width, height } = ROOM
  icon.rect(x, y, width, height, wall)
  if (people.length > 0) icon.rect(x, y, width, 1, mix(wall, '#fff2cc', 0.5))
  icon.rect(x, y + height - 1, width, 1, floor)
  people.forEach((color, index) => {
    const left = x + (people.length === 1 ? 3 : 1 + index * 4)
    paintPerson(icon, left, y, color)
  })
}

function paintTower(icon: Pixels, columns: number, floors: number): void {
  const size = icon.width
  const width = WALL * 2 + SHAFT_WIDTH + columns * (ROOM.width + SLAB)
  const height = floors * (ROOM.height + SLAB) + SLAB
  const left = Math.round((size - width) / 2)
  const top = Math.round((size - height) / 2) + 1
  const bottom = top + height

  for (let ring = 5; ring > 0; ring--) icon.rect(left - ring, top - ring, width + ring * 2, size - top + ring, seeThrough('#ffb14d', 0.05))
  icon.rect(0, bottom, size, size - bottom, '#0b1017').rect(0, bottom, size, 1, '#c98d3f')
  icon.rect(left + 4, top - 3, width - 8, 3, FRAME_SHADE).rect(left + 4, top - 3, width - 8, 1, FRAME)
  icon.rect(left, top, width, height, FRAME).rect(left + width - 1, top, 1, height, FRAME_SHADE)

  const shaftX = left + WALL
  icon.rect(shaftX, top + SLAB, SHAFT_WIDTH, height - SLAB * 2, SHAFT)
  const carY = top + SLAB + CAR_FLOOR * (ROOM.height + SLAB)
  icon.rect(shaftX + 2, top + SLAB, 1, carY - top, '#8a6a3c')
  icon.rect(shaftX, carY, SHAFT_WIDTH, ROOM.height, '#ffd27a').rect(shaftX, carY + ROOM.height - 1, SHAFT_WIDTH, 1, '#8a4a20')
  paintPerson(icon, shaftX + 1, carY, '#b3262a')

  for (let floor = 0; floor < floors; floor++) {
    for (let column = 0; column < columns; column++) {
      const x = shaftX + SHAFT_WIDTH + SLAB + column * (ROOM.width + SLAB)
      paintRoom(icon, x, top + SLAB + floor * (ROOM.height + SLAB), PLAN[floor % PLAN.length][column % PLAN[0].length])
    }
  }
}

function cutCorners(icon: Pixels, radius: number): void {
  const { width: size, data } = icon
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const awayX = Math.max(radius - x - 0.5, x + 0.5 - size + radius, 0)
      const awayY = Math.max(radius - y - 0.5, y + 0.5 - size + radius, 0)
      if (awayX * awayX + awayY * awayY > radius * radius) data[(y * size + x) * 4 + 3] = 0
    }
  }
}

function paintIcon({ grid, columns, floors, cornerRadius }: IconShape): Pixels {
  const icon = new Pixels(grid, grid)
  paintSky(icon)
  paintTower(icon, columns, floors)
  cutCorners(icon, cornerRadius)
  return icon
}

function enlarge({ width, height, data }: Pixels, scale: number): Pixels {
  const large = new Pixels(width * scale, height * scale)
  for (let y = 0; y < large.height; y++) {
    for (let x = 0; x < large.width; x++) {
      const source = (Math.floor(y / scale) * width + Math.floor(x / scale)) * 4
      large.data.set(data.subarray(source, source + 4), (y * large.width + x) * 4)
    }
  }
  return large
}

const SMALL: IconShape = { grid: 48, columns: 2, floors: 5, cornerRadius: 9 }
const LARGE: IconShape = { grid: 64, columns: 3, floors: 6, cornerRadius: 12 }
/** Every system cuts its own shape: the tower stays in the middle circle, 80 % of the width. */
const MASKABLE: IconShape = { grid: 64, columns: 2, floors: 5, cornerRadius: 0 }
const APPLE: IconShape = { grid: 60, columns: 3, floors: 6, cornerRadius: 0 }

const ICONS: [name: string, shape: IconShape, scale: number][] = [
  ['icon-48', SMALL, 1], ['icon-192', SMALL, 4], ['icon-512', LARGE, 8],
  ['maskable-192', MASKABLE, 3], ['maskable-512', MASKABLE, 8], ['apple-touch-icon', APPLE, 3],
]

mkdirSync(FOLDER, { recursive: true })
for (const [name, shape, scale] of ICONS) {
  const png = encodePng(enlarge(paintIcon(shape), scale))
  writeFileSync(join(FOLDER, `${name}.png`), png)
  console.log(`${name.padEnd(18)} ${shape.grid * scale} px  ${(png.length / 1024).toFixed(1)} kB`)
}
