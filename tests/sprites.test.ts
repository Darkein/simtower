import { expect, test } from 'vitest'
import { ROOM_TYPES } from '../src/data/catalog.ts'
import { PLACE_IDS } from '../src/data/places.ts'
import { COLOR_NAMES, colorsOf } from '../src/render/art/palette.ts'
import { PERSON_KINDS, PERSON_VARIANTS, WALK_FRAMES, drawPerson } from '../src/render/art/people.ts'
import { drawRoom, type RoomLook } from '../src/render/art/rooms.ts'
import { SCENERY, type Layer } from '../src/render/art/scenery.ts'

const PALETTE_SIZE = 48
/** Empty, both pictures of the animation, night. */
const LOOKS: RoomLook[] = ['vacant', 'busy1', 'busy2', 'night']
const picture = (pixels: { data: Uint8Array }) => pixels.data.join()

test('each place has 48 different colors', () => {
  for (const place of PLACE_IDS) {
    expect(COLOR_NAMES.length).toBe(PALETTE_SIZE)
    expect(new Set(Object.values(colorsOf(place))).size).toBe(PALETTE_SIZE)
  }
})

test.each(ROOM_TYPES)('%s has a different drawing for each state', (type) => {
  const pictures = LOOKS.map((look) => picture(drawRoom(type, look, 0)))
  expect(new Set(pictures).size).toBe(LOOKS.length)
})

test('every public and figure has its own silhouette and walks', () => {
  const silhouettes = new Set<string>()
  for (let kind = 0; kind < PERSON_KINDS; kind++) {
    silhouettes.add(drawPerson(kind, 0, 0, 0).data.map((color) => (color === 0 ? 0 : 1)).join())
    const steps = Array.from({ length: WALK_FRAMES }, (_, frame) => picture(drawPerson(kind, PERSON_VARIANTS - 1, 0, frame)))
    expect(new Set(steps).size).toBeGreaterThan(2)
  }
  expect(silhouettes.size).toBe(PERSON_KINDS)
})

test('each place draws its landscape and its street', () => {
  for (const place of PLACE_IDS) {
    for (const layer of [0, 1, 2] as Layer[]) expect(SCENERY[place].drawLayer(layer, false).data.some((color) => color > 0)).toBe(true)
    expect(SCENERY[place].movers.length).toBeGreaterThan(2)
  }
})
