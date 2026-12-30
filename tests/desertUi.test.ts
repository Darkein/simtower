import { expect, test } from 'vitest'
import { PLACES } from '../src/data/places.ts'
import { floorsName, groundLimitText, holdsTowerText, partlyUsedText, refusalText, shareChangeText, shareText } from '../src/data/texts.ts'
import { highestFloorIn, holdingText } from '../src/ui/ground.ts'
import { findEnd } from '../src/ui/shaftResizer.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { ROOMS, SHAFTS } from '../src/data/catalog.ts'
import type { Command } from '../src/sim/commands.ts'
import { newTower, room, roomOf } from './towers.ts'

const { freeFloors, floorsEach } = PLACES.desert.foundations!
const lift = (top: number): Command => ({ type: 'buildShaft', kind: 'standard', x: 50, bottom: 0, top, cars: 2 })
const FOUNDATION = room('foundation', 0, -2)
const newDesert = (commands: Command[]) => newTower(commands, { place: PLACES.desert, star: 5 })
const plain = (text: string) => text.replaceAll('\u00a0', ' ')

test('an elevator is pulled up to what the ground carries, and says what is missing', () => {
  for (const foundations of [[], [FOUNDATION]]) {
    const tower = newDesert([lift(5), ...foundations])
    const view = buildingView(tower)
    const highest = freeFloors + foundations.length * floorsEach
    expect(highestFloorIn(view)).toBe(highest)
    expect(gameStatus(tower, undefined, 'none').ground?.highestFloor).toBe(highest)
    expect(findEnd(view.shafts[0], 'top', highest, view)).toEqual({ floor: highest })
    expect(findEnd(view.shafts[0], 'top', highest + 3, view)).toEqual({ floor: highest, limit: groundLimitText(highest) })
  }
  const city = buildingView(newTower([lift(5)], { place: PLACES.city }))
  expect(highestFloorIn(city)).toBe(PLACES.city.floors - 1)
})

test('stretching an elevator under the ground tells the cells left', () => {
  const tower = newDesert([lift(5)])
  const stretch = (bottom: number, top = 5) => tower.quote({ type: 'resizeShaft', shaft: 0, bottom, top }).basementCellsLeft
  const before = gameStatus(tower, undefined, 'none').ground!.basementCellsLeft
  expect(stretch(0, 6)).toBeUndefined()
  expect(stretch(-3)).toBe(before - 3 * SHAFTS.standard.width)
  const { basementCellsLeft } = tower.quote(room('cooling', 60, -2))
  expect(basementCellsLeft).toBe(before - 2 * ROOMS.cooling.width)
  tower.apply({ type: 'resizeShaft', shaft: 0, bottom: -3, top: 5 })
  expect(gameStatus(tower, undefined, 'none').ground?.basementCellsLeft).toBe(before - 3 * SHAFTS.standard.width)
  expect(stretch(-1)).toBe(before - SHAFTS.standard.width)
})

test('a foundation says why it stays, and down to which floor to go', () => {
  const tower = newDesert([FOUNDATION, lift(freeFloors)])
  const target = () => ({ kind: 'room' as const, id: roomOf(tower.world, 'foundation').id })
  const ground = () => gameStatus(tower, undefined, 'none').ground
  expect(holdingText(target(), buildingView(tower), ground())).toBeUndefined()
  tower.apply({ type: 'resizeShaft', shaft: 0, bottom: 0, top: freeFloors + 1 })
  expect(holdingText(target(), buildingView(tower), ground())).toBe(holdsTowerText(freeFloors))
  expect(tower.apply({ type: 'demolish', target: target() })).toBe('holds-tower')
  expect(refusalText('holds-tower', ground())).toBe(holdsTowerText(freeFloors))
  expect(refusalText('needs-foundation', ground())).toBe(groundLimitText(freeFloors + floorsEach))
  expect(holdingText({ kind: 'shaft', id: target().id }, buildingView(tower), ground())).toBeUndefined()
})

test('a room across the ground names both sides of it', () => {
  expect([floorsName(-1, 0), floorsName(-2, 1), floorsName(-2, -1)]).toEqual(['Sous-sol 1 et rez-de-chaussée', 'Sous-sol 2 à étage 1', 'Sous-sols 2 et 1'])
})

test('the share of the cold is told in one sentence', () => {
  const cells = { clients: 40, offices: 160, hotel: 78, homes: 0 }
  const all = (value: number) => ({ clients: value, offices: value, hotel: value, homes: value })
  expect(plain(shareText(all(52), cells, undefined))).toBe('52 % partout')
  expect(plain(shareText({ ...all(39), hotel: 100 }, cells, 'hotel'))).toBe('Chambres 100 %, le reste 39 %')
  expect(plain(shareText(all(100), cells, 'hotel'))).toBe('100 % partout')
  expect(plain(shareText({ ...all(0), hotel: 80 }, { clients: 0, offices: 0, hotel: 200, homes: 0 }, 'hotel')), 'nobody else').toBe('Chambres 80 %')
  expect(plain(shareChangeText(all(39), all(48), cells, undefined))).toBe('de 39 à 48 %')
  expect(plain(shareChangeText({ ...all(0), hotel: 100 }, { ...all(12), hotel: 100 }, cells, 'hotel'))).toBe('Chambres 100 %, le reste de 0 à 12 %')
  expect(plain(partlyUsedText(40))).toBe('Elle n’aurait que 40 cases à rafraîchir, sur 150.')
})
