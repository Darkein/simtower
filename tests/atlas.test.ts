import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LINKED_ROOMS, ROOM_TYPES, STAIRS, roomSpec, type RoomType } from '../src/data/catalog.ts'
import { FEAT_ROOMS } from '../src/data/feats.ts'
import { FIND_KINDS, PLACE_IDS } from '../src/data/places.ts'
import { JOBS, TEAMS } from '../src/data/staff.ts'
import { CATS, COOLING_FANS, COOLING_FAN_PX, COOLING_FAN_TURNS, EDGE_BAYS, EDGE_SIDES, FRONTS, INNER_STAIRS_STYLES, RUBBLE, RUIN } from '../src/render/atlas/parts.ts'
import { CELL_PX, LEVEL_PX, LIGHT_STATES, ROOM_PX, type Atlas, type Frame } from '../src/render/atlas/types.ts'
import { CROWNS, CROWN_NAMES, Face, ROOF_KINDS, WALL_KINDS } from '../src/render/facades.ts'
import { POSTURES } from '../tools/art/people/postures.ts'

const atlas = JSON.parse(readFileSync('src/render/atlas/atlas.json', 'utf8')) as Atlas
const activities = new Set<string>(Object.values(POSTURES).flat())

function pageSize(file: string): [number, number] {
  const png = readFileSync(`public/art/${file}`)
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}

describe('atlas', () => {
  it('has a picture of every room, at its size, above and below ground', () => {
    for (const type of ROOM_TYPES) {
      const { width, height = 1, floors } = roomSpec(type)
      const rooms = atlas.rooms.filter((room) => room.type === type)
      expect(rooms.some((room) => !room.isBasement), type).toBe(floors !== 'basement')
      expect(rooms.some((room) => room.isBasement), type).toBe(floors === 'any' || floors === 'basement')
      for (const room of rooms) {
        expect(room.width).toBe(width * CELL_PX)
        expect(room.height).toBe(ROOM_PX + (height - 1) * LEVEL_PX)
        expect(room.light).toHaveLength(width)
      }
    }
  })

  it('keeps every frame inside its page', () => {
    const sizes = Object.fromEntries(Object.entries(atlas.pages).map(([page, file]) => {
      expect(existsSync(`public/art/${file}`), file).toBe(true)
      return [page, pageSize(file)]
    }))
    const frames: Frame[] = [
      ...atlas.rooms.flatMap(({ show }) => (show ? [show.back, show.front!] : [])),
      ...atlas.rooms.flatMap(({ back, front }) => LIGHT_STATES.flatMap((state) => [back[state], ...(front ? [front[state]] : [])])),
      ...atlas.people.flatMap(({ activities }) => Object.values(activities).flatMap(({ frames: pictures }) => pictures)),
      ...Object.values(atlas.parts),
    ]
    for (const { page, x, y, w, h } of frames) {
      const [pageWidth, pageHeight] = sizes[page]
      expect(x + w <= pageWidth && y + h <= pageHeight && pageWidth <= 2048 && pageHeight <= 2048).toBe(true)
    }
  })

  it('gives every person a place of their own, with known activities', () => {
    for (const { type, plan, width, height, spots } of atlas.rooms) {
      const places = new Set(spots.map(({ x, y }) => `${x},${y}`))
      const names = new Set(spots.map(({ name }) => name))
      expect(places.size, `${type} ${plan}`).toBe(spots.length)
      expect(names.size, `${type} ${plan}`).toBe(spots.length)
      for (const spot of spots) {
        expect(spot.x > 0 && spot.x < width && spot.y > 0 && spot.y <= height, `${type} ${plan} ${spot.name}`).toBe(true)
        expect(spot.activities.length).toBeGreaterThan(0)
        for (const activity of spot.activities) expect(activities.has(activity), activity).toBe(true)
      }
    }
  })

  it('has enough places for those who live, work or sleep in a room', () => {
    for (const type of ['office', 'apartment', 'duplex', 'studio', 'hotelRoom', 'suite'] as const) {
      for (const room of atlas.rooms.filter((other) => other.type === type)) {
        const adults = room.spots.filter(({ name }) => !name.startsWith('child'))
        expect(adults.length, `${type} ${room.plan}`).toBeGreaterThanOrEqual(roomSpec(type).capacity)
      }
    }
  })

  it('has a bed and a place awake for every guest who arrives in a group, children apart', () => {
    for (const [type, adults, children] of [['familyRoom', 2, 2], ['hostel', 10, 0]] as const) {
      for (const { plan, spots } of atlas.rooms.filter((room) => room.type === type)) {
        for (const isAsleep of [true, false]) {
          const places = spots.filter(({ activities: [first] }) => first.startsWith('sleep') === isAsleep)
          const childPlaces = places.filter(({ name }) => name.startsWith('child'))
          expect(childPlaces.length, `${type} ${plan}`).toBe(children)
          expect(places.length - childPlaces.length, `${type} ${plan}`).toBeGreaterThanOrEqual(adults)
        }
      }
    }
  })

  it('lets people live on both floors of a duplex, with a bed for each', () => {
    const { capacity } = roomSpec('duplex')
    const duplexes = atlas.rooms.filter(({ type }) => type === 'duplex')
    expect(new Set(duplexes.map(({ plan }) => plan)).size).toBeGreaterThanOrEqual(3)
    for (const { plan, spots } of duplexes) {
      // On the slab of the upper floor, or on the lowest one.
      for (const { name, y } of spots) expect(y <= ROOM_PX || y > ROOM_PX + LEVEL_PX - 20, `${plan} ${name}`).toBe(true)
      const isBed = ({ activities: [first] }: (typeof spots)[number]) => first.startsWith('sleep')
      const awake = spots.filter((spot) => !isBed(spot) && !spot.name.startsWith('child'))
      expect(spots.filter(isBed), `beds of ${plan}`).toHaveLength(capacity)
      expect(awake.length, `${plan}`).toBeGreaterThanOrEqual(capacity)
      for (const isUpper of [true, false]) expect(awake.filter(({ y }) => y < LEVEL_PX === isUpper).length, `${plan}`).toBeGreaterThanOrEqual(3)
    }
  })

  it('has places for the queue of a bakery and for the patients of a surgery', () => {
    for (const [type, least] of [['bakery', 12], ['clinic', 7]] as const) {
      for (const { plan, spots } of atlas.rooms.filter((room) => room.type === type)) {
        expect(spots.filter(({ name }) => !/^(staff|child)/.test(name)).length, `${type} ${plan}`).toBeGreaterThanOrEqual(least)
      }
    }
  })

  it('has places for guests, the team and children on every floor of the great places, at the height of its floor', () => {
    for (const type of FEAT_ROOMS) {
      const { seats = 0, height: floors = 1 } = roomSpec(type)
      const plans = atlas.rooms.filter((room) => room.type === type)
      expect(plans.length, type).toBeGreaterThanOrEqual(2)
      for (const { plan, height, spots } of plans) {
        const isGuest = (name: string) => !/^(staff|child)/.test(name)
        const share = spots.filter(({ name }) => isGuest(name)).length / seats
        expect(share, `${type} ${plan}`).toBeGreaterThan(0.2)
        for (let storey = 0; storey < floors; storey++) {
          const [top, bottom] = [height - ROOM_PX - storey * LEVEL_PX, height - storey * LEVEL_PX]
          const there = spots.filter(({ y }) => y > top && y <= bottom).map(({ name }) => name)
          for (const [who, isThem] of [['guests', isGuest], ['staff', (name: string) => name.startsWith('staff')], ['children', (name: string) => name.startsWith('child')]] as const) {
            expect(there.some(isThem), `${who} on floor ${storey} of ${type} ${plan}`).toBe(true)
          }
        }
        // The slab between two floors is nobody's place, but the rows of a cinema climb from one to the other.
        if (type !== 'cinema') for (const { name, y } of spots) expect((height - y) % LEVEL_PX, `${type} ${plan} ${name}`).toBeLessThanOrEqual(ROOM_PX)
      }
    }
  })

  it('has fans that turn in a cooling, and another picture of it once it stopped', () => {
    const [cooling] = atlas.rooms.filter(({ type }) => type === 'cooling')
    for (const { x, y } of COOLING_FANS) expect(x >= 0 && y >= 0 && x + COOLING_FAN_PX <= cooling.width && y + COOLING_FAN_PX <= cooling.height).toBe(true)
    const turns = Array.from({ length: COOLING_FAN_TURNS }, (_, turn) => atlas.parts[`cooling.fan.${turn}.day`])
    expect(new Set(turns.map(({ page, x, y }) => `${page} ${x} ${y}`)).size).toBe(COOLING_FAN_TURNS)
    expect(atlas.parts['cooling.mist.day']).toBeDefined()
    expect(cooling.back.dayOff).not.toEqual(cooling.back.dayOn)
    // Blue at work, red once stopped: from afar too.
    const [atWork, stopped] = (['dayOn', 'dayOff'] as const).map((state) => (cooling.far[state] >> 16) - (cooling.far[state] & 255))
    expect(atWork).toBeLessThan(0)
    expect(stopped).toBeGreaterThan(0)
  })

  it('turns the lamps down in the rooms with shows only', () => {
    for (const { type, plan, show, width } of atlas.rooms) {
      expect(show !== undefined, `${type} ${plan}`).toBe(roomSpec(type).showMinutes !== undefined)
      if (show) expect(show.light).toHaveLength(width / CELL_PX)
    }
  })

  it('has clothes for the whole team of the rooms with their own uniform', () => {
    for (const type of ['bakery', 'clinic', ...FEAT_ROOMS] as const) {
      const { job, usual } = TEAMS[type]!
      const team = atlas.people.filter(({ room }) => room === type)
      // Large teams have a few twins.
      expect(team.length, type).toBeGreaterThanOrEqual(Math.min(usual, 5))
      const known = team.map(({ activities: each }) => Object.keys(each))
      for (const { group } of team) expect(group).toBe(job)
      for (const { spots } of atlas.rooms.filter((room) => room.type === type)) {
        for (const { name, activities: [first] } of spots.filter((spot) => spot.name.startsWith('staff'))) for (const each of known) expect(each, name).toContain(first)
      }
    }
  })

  it('puts every child to bed', () => {
    for (const { id, activities: known } of atlas.people.filter(({ isChild }) => isChild)) expect(Object.keys(known), id).toContain('sleepFront')
  })

  it('has an open flight and a partition for each place, and one rail', () => {
    const prefixes = PLACE_IDS.map((place) => (place === 'city' ? '' : `${place}.`))
    const names = ['stairs.rail', ...prefixes.flatMap((prefix) => [`${prefix}stairs`, `${prefix}partition`])]
    for (const name of names.flatMap((name) => [`${name}.day`, `${name}.night`])) {
      const { w, h, offsetX, offsetY } = atlas.parts[name]
      const isPartition = name.includes('partition')
      expect(offsetX + w, name).toBe(isPartition ? 6 : STAIRS.width * CELL_PX)
      expect(offsetY + h, name).toBeLessThanOrEqual(isPartition ? ROOM_PX : 2 * LEVEL_PX)
    }
  })

  it('has stairs with their own rail for each style of linked rooms, and a greenhouse for two gardens', () => {
    const boxes: [name: string, width: number][] = [...INNER_STAIRS_STYLES.flatMap((style) => [`stairs.inner.${style}`, `stairs.inner.${style}.rail`]).map((name): [string, number] => [name, STAIRS.width]), ['greenhouse', roomSpec('garden').width]]
    for (const [name, width] of boxes) {
      for (const { w, h, offsetX, offsetY } of [atlas.parts[`${name}.day`], atlas.parts[`${name}.night`]]) {
        expect(offsetX + w, name).toBeLessThanOrEqual(width * CELL_PX)
        expect(offsetY + h, name).toBeLessThanOrEqual(LEVEL_PX + ROOM_PX)
      }
    }
  })

  it('has two ways at least to furnish the rooms that can be linked', () => {
    for (const type of LINKED_ROOMS) {
      for (const isBasement of [false, true]) {
        const plans = new Set(atlas.rooms.filter((room) => room.type === type && room.isBasement === isBasement).map(({ plan }) => plan))
        expect(plans.size, type).not.toBe(1)
      }
    }
  })

  it('moves the places and the light along with the furniture when a plan is the mirror of another', () => {
    for (const type of ['spa', 'skyBar', 'breakRoom'] as const) {
      const [first, second] = [0, 1].map((plan) => atlas.rooms.find((room) => room.type === type && room.plan === plan)!)
      expect(second.spots).toEqual(first.spots.map((spot) => ({ ...spot, x: first.width - spot.x, facing: -spot.facing })))
      expect(second.light, type).toEqual(first.light.toReversed())
    }
  })

  it('dresses every job in at least two ways, for work, breaks and strikes', () => {
    for (const job of JOBS) {
      const bodies = atlas.people.filter(({ group, room }) => group === job && !room)
      expect(bodies.length, job).toBeGreaterThanOrEqual(2)
      for (const { id, activities: known } of bodies) expect(Object.keys(known), id).toEqual(expect.arrayContaining(['walk', 'sit', 'picket']))
    }
  })

  it('has a place for everybody in the usual team of a room', () => {
    // In their own rooms, cleaners and technicians take the ordinary places.
    const isForStaff = (type: RoomType, name: string) => type === 'janitor' || type === 'technical' || name.startsWith('staff')
    const isUpperHall = ({ type, plan }: { type: RoomType; plan: number }) => type === 'hall' && plan === 0
    for (const room of atlas.rooms.filter((each) => TEAMS[each.type] && !isUpperHall(each))) {
      const places = room.spots.filter(({ name }) => isForStaff(room.type, name))
      expect(places.length, `${room.type} ${room.plan}`).toBeGreaterThanOrEqual(TEAMS[room.type]!.usual)
    }
  })

  it('has every picture that an old building may ask for', () => {
    const several = (name: string, count: number) => Array.from({ length: count }, (_, index) => `${name}.${index}`)
    const faces = Object.values(Face).length
    const names = [
      ...WALL_KINDS.flatMap((kind) => [`front.${kind}`, `front.${kind}.ground`]), ...ROOF_KINDS.map((kind) => `roof.${kind}.end`), 'front.cellar', 'front.arcade', 'roof.balustrade',
      ...several('front.window', faces), ...several('front.door', faces), ...several('front.cracks', FRONTS.cracks), ...several('front.cracks.light', FRONTS.cracks), ...several('front.ivy', FRONTS.ivies),
      ...several('roof.tiles', FRONTS.tiles), ...several('roof.tiles.broken', FRONTS.tiles), ...several('roof.statue', FRONTS.statues), ...several('linen', FRONTS.linen),
      ...several('rubble.end', RUBBLE.ends), ...several('rubble.middle', RUBBLE.middles), ...several('ruin.scars.0', RUIN.scars), ...several('ruin.scars.1', RUIN.scars), ...several('ruin.thing', RUIN.things), ...several('ruin.weeds', RUIN.weeds), ...several('ruin.ivy', RUIN.ivies),
      ...several('cat.asleep.0', CATS), ...several('cat.asleep.1', CATS), ...several('cat.run.0', CATS), ...several('cat.run.1', CATS), ...several('bat', 2), 'pigeon.stand', 'pigeon.fly.0', 'pigeon.fly.1', 'puff', 'ruin.fig', 'ruin.ray', 'old.floor', 'old.floor.ground', 'old.floor.blank', 'old.cellar', 'old.cellar.clean', 'old.cellar.blank', 'old.trim', 'old.stairwell', 'find.glow',
      ...['window', 'door', 'shop'].flatMap((opening) => several(`old.${opening}`, 2)), ...['window', 'arch', 'cellar'].map((bay) => `old.pier.${bay}`),
      ...EDGE_BAYS.flatMap((bay) => EDGE_SIDES.flatMap((side) => [...several(`old.edge.${bay}.${side}`, 2), ...(bay === 'cellar' ? [] : several(`old.edge.${bay}.${side}.own`, 2))])),
      ...FIND_KINDS.flatMap((kind) => [`find.${kind}.own`, ...(kind === 'fresco' ? [] : [`find.${kind}.stone`, `find.${kind}.lit`])]),
    ]
    for (const name of names) expect(atlas.parts[name], name).toBeDefined()
    for (const name of CROWN_NAMES) {
      for (const part of ['wall', 'detail']) {
        const { w, h, offsetX, offsetY } = atlas.parts[`crown.${name}.${part}`]
        expect(offsetX + w <= CROWNS[name].width && offsetY + h <= CROWNS[name].height, name).toBe(true)
        expect(atlas.parts[`crown.${name}.${part}.far`], name).toBeDefined()
      }
      // The skylight of a market hall has only windows, and none of them is lit.
      expect(atlas.parts[`crown.${name}.lit`] !== undefined, name).toBe(name !== 'skylight')
    }
  })

  it('shows the works of each great project', () => {
    for (const type of ROOM_TYPES.filter((type) => roomSpec(type).use === 'project')) {
      for (const stage of [0, 1, 2]) expect(atlas.parts[`site.${type}.${stage}.day`]).toBeDefined()
    }
  })
})
