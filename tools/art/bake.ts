import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Atlas, PersonArt } from '../../src/render/atlas/types.ts'
import { Packer } from './pack.ts'
import type { PaintedPerson } from './painted.ts'
import { paintParts } from './parts/index.ts'
import { paintPeople } from './people/index.ts'
import { paintPlaces } from './places/index.ts'
import { encodePng } from './png.ts'
import { paintRooms } from './rooms/index.ts'

const PROJECT = join(import.meta.dirname, '../..')
const PAGE_FOLDER = join(PROJECT, 'public/art')
const ATLAS_FILE = join(PROJECT, 'src/render/atlas/atlas.json')

function packPeople(people: readonly PaintedPerson[], packer: Packer): PersonArt[] {
  return people.map(({ id, group, isChild, room, activities }) => ({
    id, group, isChild, ...(room && { room }),
    activities: Object.fromEntries(Object.entries(activities).map(([name, { pictures, durations, anchorX, anchorY }]) => [
      name, { frames: pictures.map((picture) => packer.addNonEmpty(picture)), durations, anchorX, anchorY },
    ])),
  }))
}

function previousPages(): string[] {
  return existsSync(ATLAS_FILE) ? Object.values((JSON.parse(readFileSync(ATLAS_FILE, 'utf8')) as Atlas).pages) : []
}

const start = performance.now()
const roomPacker = new Packer('rooms', true)
const partPacker = new Packer('parts', true)
const peoplePacker = new Packer('people')
const placePacker = new Packer('places')

const atlas: Atlas = { pages: {}, rooms: paintRooms(roomPacker), people: packPeople(paintPeople(), peoplePacker), parts: {} }
for (const [packer, pictures] of [[partPacker, paintParts()], [placePacker, paintPlaces()]] as const) {
  for (const [name, picture] of Object.entries(pictures)) atlas.parts[name] = packer.addNonEmpty(picture)
}

mkdirSync(PAGE_FOLDER, { recursive: true })
const stale = new Set(previousPages())
let totalBytes = 0
for (const packer of [roomPacker, partPacker, peoplePacker, placePacker]) {
  for (const [name, page] of packer.pages()) {
    const png = encodePng(page)
    const version = createHash('sha256').update(png).digest('hex').slice(0, 8)
    const file = `${name}.${version}.png`
    atlas.pages[name] = file
    stale.delete(file)
    writeFileSync(join(PAGE_FOLDER, file), png)
    totalBytes += png.length
    console.log(`${file.padEnd(28)} ${page.width} × ${page.height}  ${Math.round(png.length / 1024)} kB`)
  }
}
const json = JSON.stringify(atlas)
writeFileSync(ATLAS_FILE, json)
for (const file of stale) rmSync(join(PAGE_FOLDER, file), { force: true })

console.log(`${atlas.rooms.length} rooms, ${atlas.people.length} people, ${Object.keys(atlas.parts).length} parts`)
console.log(`atlas.json ${Math.round(json.length / 1024)} kB, pages ${Math.round(totalBytes / 1024)} kB, ${((performance.now() - start) / 1000).toFixed(1)} s`)
