import { describe, expect, it, test } from 'vitest'
import type { Price } from '../src/data/balance.ts'
import { MAX_LINKED_ROOMS, ROOMS, type RoomType } from '../src/data/catalog.ts'
import { linkText, linkedRoomsText } from '../src/data/texts.ts'
import type { Room } from '../src/sim/building.ts'
import { adoptPrice, blocksOf } from '../src/sim/links.ts'
import { Rng } from '../src/sim/rng.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { copyOf, newTower, room } from './towers.ts'

/** The rooms of one floor, in the order in which they were built, at places counted in widths. */
class Row {
  readonly rooms: Room[] = []

  build(place: number, type: RoomType = 'cafe', level = 5): Room {
    const added = { id: this.rooms.length, type, x: place * ROOMS[type].width, level, price: 'normal', isDemolished: false } as Room
    this.rooms.push(added)
    adoptPrice(this.rooms, added)
    return added
  }

  /** Places of the rooms of each group. */
  get groups(): number[][] {
    return [...new Set([...blocksOf(this.rooms).values()].flat())].map((group) => group.map(({ type, x }) => x / ROOMS[type].width))
  }
}

function rowOf(...places: number[]): Row {
  const row = new Row()
  for (const place of places) row.build(place)
  return row
}

test('three neighbours at most are linked, the oldest first', () => {
  expect(rowOf(0, 1, 2, 3, 4).groups).toEqual([[0, 1, 2], [3, 4]])
  expect(rowOf(4, 3, 2, 1, 0).groups).toEqual([[2, 3, 4], [0, 1]])
  expect(rowOf(0, 2, 1).groups).toEqual([[0, 1, 2]])
  expect(rowOf(0, 1, 3, 4, 2).groups).toEqual([[0, 1, 2], [3, 4]])
})

test('only touching rooms of the same type, floor and price are linked', () => {
  const row = rowOf(0, 2)
  row.build(1, 'cafe', 8)
  expect(row.groups).toEqual([[0], [2], [1]])
  row.build(0, 'hotelRoom', 7)
  row.build(1, 'hotelRoom', 7)
  expect(row.groups).toEqual([[0], [2], [1]])
  const mixed = new Row()
  mixed.build(3, 'restaurant')
  mixed.build(4, 'shop')
  expect(mixed.groups).toEqual([[3], [4]])
  const pair = rowOf(0, 1)
  pair.rooms[1].price = 'high'
  expect(pair.groups).toEqual([[0], [1]])
})

test('a new room takes the price of the neighbour that it is linked to', () => {
  const row = rowOf(0)
  row.rooms[0].price = 'high'
  expect(row.build(1).price).toBe('high')

  const gap = rowOf(0, 2)
  gap.rooms[0].price = 'low'
  gap.rooms[1].price = 'high'
  expect(gap.build(1).price).toBe('low')
  expect(gap.groups).toEqual([[0, 1], [2]])

  const full = rowOf(0, 1, 2)
  for (const each of full.rooms) each.price = 'high'
  expect(full.build(3).price).toBe('normal')
  full.rooms[3].isDemolished = true
  full.build(4).price = 'low'
  expect(full.build(3).price).toBe('low')

  const hotel = new Row()
  hotel.build(0, 'hotelRoom').price = 'high'
  expect(hotel.build(1, 'hotelRoom').price).toBe('normal')
})

test('a demolished room leaves its group', () => {
  const row = rowOf(0, 1, 2)
  row.rooms[1].isDemolished = true
  expect(row.groups).toEqual([[0], [2]])
  row.build(1)
  expect(row.groups).toEqual([[0, 1, 2]])
})

test('in random rows, a construction never breaks a group', () => {
  const rng = new Rng(5)
  const prices: Price[] = ['low', 'normal', 'high']
  for (let round = 0; round < 300; round++) {
    const row = new Row()
    for (let step = 0; step < 25; step++) {
      const standing = row.rooms.filter(({ isDemolished }) => !isDemolished)
      const before = row.groups
      const place = rng.between(0, 9)
      const there = standing.find(({ x }) => x === place * ROOMS.cafe.width)
      if (!there) row.build(place)
      else if (rng.between(0, 1) === 0) there.isDemolished = true
      else there.price = prices[rng.between(0, 2)]
      const groups = new Set([...blocksOf(row.rooms).values()].flat())
      for (const group of groups) {
        expect(group.length).toBeLessThanOrEqual(MAX_LINKED_ROOMS)
        group.slice(1).forEach((each, index) => expect([each.x, each.price]).toEqual([group[index].x + ROOMS.cafe.width, group[0].price]))
      }
      if (!there) for (const group of before) expect(row.groups.some((after) => group.every((each) => after.includes(each)))).toBe(true)
    }
  }
})

test('the display learns which walls are missing, and the sheet how many rooms are linked', () => {
  const simulation = newTower([0, 1, 2, 3].map((place) => room('cafe', 80 + place * ROOMS.cafe.width, 1)))
  const cafes = buildingView(simulation).rooms.filter(({ type }) => type === 'cafe')
  expect(cafes.map(({ isOpenLeft }) => isOpenLeft)).toEqual([false, true, true, false])
  const linkedTo = (id: number) => gameStatus(simulation, { kind: 'room', id }, 'none').detail
  expect(linkedTo(cafes[0].id)).toMatchObject({ linkedRooms: 2 })
  expect(linkedTo(cafes[3].id)).toMatchObject({ linkedRooms: 0 })
})

describe('in the game', () => {
  const cafesOf = (simulation: Simulation) => simulation.world.building.rooms.slice(1).filter(({ isDemolished }) => !isDemolished)
  const pricesOf = (simulation: Simulation) => cafesOf(simulation).map(({ price }) => price)
  const cafeAt = (place: number) => room('cafe', 80 + place * ROOMS.cafe.width, 1)
  const linksOf = (simulation: Simulation) =>
    buildingView(simulation).rooms.filter(({ type }) => type === 'cafe').map(({ isOpenLeft }) => isOpenLeft)
  const setPrice = (simulation: Simulation, id: number, price: Price) => {
    const { version } = simulation.world.building
    expect(simulation.apply({ type: 'setPrice', room: id, price })).toBeUndefined()
    return simulation.world.building.version > version
  }

  it('one price is chosen for the whole group, and the walls follow', () => {
    const simulation = newTower([0, 1, 2, 3, 4].map(cafeAt))
    expect(setPrice(simulation, 2, 'high')).toBe(true)
    expect(pricesOf(simulation)).toEqual(['high', 'high', 'high', 'normal', 'normal'])
    expect(linksOf(simulation)).toEqual([false, true, true, false, true])
    expect(copyOf(simulation).hash()).toBe(simulation.hash())
  })

  it('a price moves neither the other rooms of the floor, nor the walls of rooms that are never linked', () => {
    const simulation = newTower([room('hotelRoom', 80, 1), room('hotelRoom', 80 + ROOMS.hotelRoom.width, 1)])
    expect(setPrice(simulation, 1, 'low')).toBe(false)
    expect(pricesOf(simulation)).toEqual(['low', 'normal'])
  })

  it('a new room takes the price of its group, and its undoing leaves it to the others', () => {
    const simulation = newTower([cafeAt(0)])
    setPrice(simulation, 1, 'high')
    expect(simulation.apply(cafeAt(1))).toBeUndefined()
    expect(pricesOf(simulation)).toEqual(['high', 'high'])
    expect(simulation.apply({ type: 'undo' })).toBeUndefined()
    expect(pricesOf(simulation)).toEqual(['high'])
  })

  it('a demolished room splits its group, and each side then has its own price', () => {
    const simulation = newTower([0, 1, 2].map(cafeAt))
    expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id: 2 } })).toBeUndefined()
    expect(linksOf(simulation)).toEqual([false, false])
    setPrice(simulation, 1, 'low')
    expect(pricesOf(simulation)).toEqual(['low', 'normal'])
  })
})

test('the price of a group is told in French', () => {
  expect(linkedRoomsText('cafe', 2)).toBe('Même prix pour les 3\u00a0cafés reliés.')
  expect(linkedRoomsText('shop', 1)).toBe('Même prix pour les 2\u00a0boutiques reliées.')
})

test('two linked floors are named, whatever they are', () => {
  expect(linkedRoomsText('cafe', 5, [3, 4])).toBe('6\u00a0cafés reliés, étages 3 et 4 : même prix.')
  expect(linkedRoomsText('library', 1, [0, 1])).toBe('2\u00a0médiathèques reliées, rez-de-chaussée et étage 1 : même prix.')
  expect(linkedRoomsText('gallery', 1, [-1, 0])).toBe('2\u00a0galeries reliées, sous-sol 1 et rez-de-chaussée : même prix.')
})

test('rooms without a price are linked without one', () => {
  expect(linkedRoomsText('parking', 3, [-2, -1])).toBe('4\u00a0parkings reliés, sous-sols 1 et 2.')
  expect(linkedRoomsText('breakRoom', 1)).toBe('2\u00a0salles de repos reliées.')
})

test('the preview says where the neighbour is, and only a price that is not the usual one', () => {
  expect(linkText('cafe', { side: 'below', price: 'high' })).toBe('Relié au café du dessous, prix\u00a0élevé')
  expect(linkText('shop', { side: 'beside', price: 'low' })).toBe('Reliée à la boutique d’à côté, prix\u00a0bas')
  expect(linkText('janitor', { side: 'above', price: 'normal' })).toBe('Relié au local d’entretien du dessus')
})
