/** Draws every sprite on one sheet, to look at them without starting the game. */
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { ROOMS, ROOM_TYPES, roomSpec } from '../../src/data/catalog.ts'
import { PLACE_IDS, type PlaceId } from '../../src/data/places.ts'
import { LAYER_WIDTH, SCENERY, drawGull, drawStreet, drawStreetLamp, type Layer } from '../../src/render/art/scenery.ts'
import { COLOR_NAMES, colorsOf } from '../../src/render/art/palette.ts'
import { IDLE_FRAME, PERSON_KINDS, PERSON_VARIANTS, WALK_FRAMES, drawPerson } from '../../src/render/art/people.ts'
import { Pixels } from '../../src/render/art/pixels.ts'
import { ROOM_LOOKS, drawDirt, drawRoom, drawSite } from '../../src/render/art/rooms.ts'
import { heightOf } from '../../src/sim/building.ts'
import { drawCar, drawEdge, drawRoof, drawShaftLevel, drawSlab, drawStairs } from '../../src/render/art/structure.ts'

const SCALE = 2
/** Usage: node sheet.ts <file.png> [first room] [last room] [place] */
const place = (process.argv[5] ?? 'city') as PlaceId
if (!PLACE_IDS.includes(place)) throw new Error(`Unknown place: ${place}`)
const COLORS = colorsOf(place)
const [WIDTH, HEIGHT] = [1300, 1500]
const sheet = new Pixels(WIDTH, HEIGHT).rect(0, 0, WIDTH, HEIGHT, 'far')
let y = 4
const [first, last] = [Number(process.argv[3] ?? 0), Number(process.argv[4] ?? ROOM_TYPES.length)]
for (const type of ROOM_TYPES.slice(first, last)) {
  let x = 4
  for (const look of ROOM_LOOKS) {
    sheet.draw(drawRoom(type, look, 0), x, y)
    x += ROOMS[type].width * 16 + 4
  }
  sheet.draw(drawRoom(type, 'calm', 1), x, y)
  x += ROOMS[type].width * 16 + 4
  sheet.draw(drawRoom(type, 'calm', 0), x, y).draw(drawDirt(ROOMS[type].width), x, y)
  if (roomSpec(type).use === 'project') for (const days of [0, 4]) sheet.draw(drawSite(type, days / 9), 4 + (days / 4) * 164 + 984, y)
  y += heightOf(type) * 32 + 4
}
for (let kind = 0; kind < PERSON_KINDS; kind++) {
  for (let variant = 0; variant < PERSON_VARIANTS; variant++) {
    for (let frame = 0; frame <= WALK_FRAMES; frame++) {
      sheet.draw(drawPerson(kind, variant, frame === IDLE_FRAME ? variant : 0, frame), 4 + (kind % 8) * 160 + variant * 52 + frame * 10, y + Math.floor(kind / 8) * 28)
    }
  }
}
y += 60
for (let x = 0; x < 4; x++) sheet.draw(drawSlab(x > 1), 4 + x * 16, y)
sheet.draw(drawEdge(), 80, y).draw(drawRoof(12), 100, y).draw(drawShaftLevel('standard', true), 320, y).draw(drawShaftLevel('standard', false), 356, y)
sheet.draw(drawCar('standard', false), 392, y).draw(drawCar('standard', true), 428, y).draw(drawStairs(), 470, y)
sheet.draw(drawStreet(), 520, y).draw(drawStreetLamp(true), 660, y).draw(drawStreetLamp(false), 684, y)
const { movers, drawTree, drawLayer } = SCENERY[place]
movers.forEach((draw, index) => sheet.draw(draw(), 710 + (index % 3) * 90, y + Math.floor(index / 3) * 24))
sheet.draw(drawGull(false), 1000, y).draw(drawGull(true), 1020, y)
if (drawTree) sheet.draw(drawTree(), 1050, y)
y += 80
for (const [column, isLit] of [false, true].entries()) {
  for (const layer of [0, 1, 2] as Layer[]) {
    const image = drawLayer(layer, isLit)
    sheet.draw(drawLayer(layer, false), column * (LAYER_WIDTH + 4), y + 260 - image.height)
    if (isLit) sheet.draw(image, column * (LAYER_WIDTH + 4), y + 260 - image.height)
  }
}

const width = sheet.width * SCALE
const height = Math.min(HEIGHT, y + 264) * SCALE
const raw = Buffer.alloc((width * 3 + 1) * height)
for (let row = 0; row < height; row++) {
  for (let column = 0; column < width; column++) {
    const value = sheet.data[Math.floor(row / SCALE) * sheet.width + Math.floor(column / SCALE)]
    raw.writeUIntBE(Number.parseInt(COLORS[COLOR_NAMES[value - 1]].slice(1), 16), row * (width * 3 + 1) + 1 + column * 3, 3)
  }
}
function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data])
  const size = Buffer.alloc(4)
  size.writeUInt32BE(data.length)
  const check = Buffer.alloc(4)
  check.writeUInt32BE(crc32(body))
  return Buffer.concat([size, body, check])
}
const header = Buffer.alloc(13)
header.writeUInt32BE(width, 0)
header.writeUInt32BE(height, 4)
header.set([8, 2, 0, 0, 0], 8)
const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
writeFileSync(process.argv[2], Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
