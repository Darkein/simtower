import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { PLACES, type Outline, type Place } from '../src/data/places.ts'
import { TowerAtlas, type Picture } from '../src/render/atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX, type Atlas } from '../src/render/atlas/types.ts'
import { Camera } from '../src/render/camera.ts'
import { clearedShareAt } from '../src/render/clearedShare.ts'
import { CROWNS, EAVES_PX, FACE_PX, Face, faceAt, faceOf, floorFaceAt } from '../src/render/facades.ts'
import { FarView } from '../src/render/farView.ts'
import { Layer } from '../src/render/layer.ts'
import { Crowd } from '../src/render/people/crowd.ts'
import { placeRooms } from '../src/render/placedRooms.ts'
import { layoutPlan, levelOnPlan, planLevels } from '../src/render/plan.ts'
import { isBuilt, type Moment } from '../src/render/places/scenery.ts'
import { roofHeights } from '../src/render/places/weather.ts'
import { RuinLife, linesOf } from '../src/render/ruinLife.ts'
import { StructureView } from '../src/render/structureView.ts'
import { isWideGround } from '../src/render/wideGround.ts'
import type { Command } from '../src/sim/commands.ts'
import { PersonState, UNITS_PER_CELL } from '../src/sim/people.ts'
import { Snapshot, Y_UNITS_PER_LEVEL, packLook } from '../src/worker/protocol.ts'
import { buildingView } from '../src/worker/writeStatus.ts'
import { newTower } from './towers.ts'

interface Drawn { name?: string; x: number; y: number; width: number; height: number; color: number }

/** Keeps what is drawn, without a graphics card. */
vi.mock('../src/render/layer.ts', async (original) => {
  class KeptLayer {
    drawn: Drawn[] = []
    container = {}
    clear = () => void (this.drawn = [])
    flush = () => {}
    add = ({ frame }: { frame: { width: number; height: number } }, x: number, y: number, color = 0xffffffff) => void this.drawn.push({ x, y, width: frame.width, height: frame.height, color })
    addPicture = ({ width, height, offsetX, offsetY, name }: Picture & { name?: string }, x: number, y: number, color = 0xffffffff) => void this.drawn.push({ name, x: x + offsetX, y: y + offsetY, width, height, color })
    addMirrored = ({ width, height, offsetX, offsetY, name }: Picture & { name?: string }, x: number, y: number, boxWidth: number) => void this.drawn.push({ name, x: x + boxWidth - offsetX - width, y: y + offsetY, width, height, color: 0xffffffff })
    addRectangle = (x: number, y: number, width: number, height: number, color: number) => void this.drawn.push({ x, y, width, height, color })
  }
  return { ...(await original<typeof import('../src/render/layer.ts')>()), Layer: KeptLayer }
})
vi.mock('../src/render/marks/numbers.ts', () => ({ addNumber: () => {} }))
vi.mock('pixi.js', async (original) => {
  const pixi = await original<typeof import('pixi.js')>()
  return { ...pixi, Container: class { addChild = () => {} } }
})

const atlas = new TowerAtlas(JSON.parse(readFileSync('src/render/atlas/atlas.json', 'utf8')) as Atlas, new Map())
for (const name of Object.keys(atlas.data.parts)) Object.assign(atlas.part(name) ?? {}, { name })
const drawnOn = (layer: Layer) => (layer as unknown as { drawn: Drawn[] }).drawn

/** An invented place: a fixed building of 6 floors with a cellar, a street of 6 cells, then a tower that grows. */
const OUTLINES: Outline[] = [
  { x: 0, width: 30, floors: 6, basements: 1, doorX: 15, standing: { bottom: -1, top: 6 }, isFixed: true },
  { x: 36, width: 64, floors: 20, basements: 1, doorX: 45 },
]
const PLACE: Place = { ...PLACES.sea, hasSeasons: false, hallX: 40, outlines: OUTLINES, width: 100, floors: 21, basements: 1 }
const RUBBLE: Place = { ...PLACE, rubble: { width: { min: 4, max: 6 }, costPerCell: 100, costPerFloor: 0, effect: { mood: -1, moodLimit: -1 }, free: [{ x: 28, width: 2, bottom: -1, top: 6 }] }, finds: { ...PLACES.oldTown.finds!, count: 40, minPerOutline: 1 } }
const lift = (x: number, bottom: number, top: number): Command => ({ type: 'buildShaft', kind: 'standard', x, bottom, top, cars: 1 })
const viewOf = (place: Place, commands: Command[] = []) => buildingView(newTower(commands, { place, money: 1e8 }))
const STREET = { left: 30 * CELL_PX, right: 36 * CELL_PX }
/** Outer walls and the ends of roofs hang over a street. */
const OVERHANG_PX = 24
const inStreet = (drawn: Drawn[]) => drawn.filter(({ x, width }) => x + width > STREET.left + OVERHANG_PX && x < STREET.right - OVERHANG_PX)

const drawFar = (view: ReturnType<typeof viewOf>) => {
  const far = new FarView(atlas)
  const everywhere = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 }
  far.draw({ view, rooms: placeRooms(view, atlas, []), area: everywhere, tick: 720, night: 0, sky: 0xffffff, snapshot: undefined })
  return drawnOn((far as unknown as { walls: Layer }).walls)
}

describe('two buildings on one ground', () => {
  const view = viewOf(PLACE, [lift(37, 0, 4), lift(2, 0, 6)])
  const structure = new StructureView(atlas)
  structure.show(view)

  it('nothing is drawn across the street, from near or from far', () => {
    for (const layer of [structure.day, structure.night, structure.outsideDay, structure.outsideNight]) {
      expect(drawnOn(layer).length).toBeGreaterThan(50)
      expect(inStreet(drawnOn(layer))).toEqual([])
    }
    expect(inStreet(drawFar(view))).toEqual([])
  })

  it('each one has its walls and its roof', () => {
    const outside = drawnOn(structure.outsideDay)
    const roofs = outside.filter(({ name }) => name?.endsWith('roof.day'))
    const topOf = (floor: number) => (view.size.floors - 1 - floor) * LEVEL_PX
    const isOver = (floor: number) => ({ y, height }: Drawn) => y + height === topOf(floor)
    expect(roofs.filter(isOver(6)).map(({ x }) => x / CELL_PX)).toEqual(Array.from({ length: 30 }, (_, cell) => cell))
    // The tower has nothing but the floors around its elevator.
    expect(roofs.filter(isOver(4)).map(({ x }) => x / CELL_PX)).toEqual([37, 38])
  })

  it('an elevator that ends under the roof of a fixed building has its machinery on it', () => {
    const tops = drawnOn(structure.outsideDay).filter(({ name }) => name?.includes('shaft.standard.top'))
    expect(tops.map(({ x }) => Math.floor(x / CELL_PX)).sort((a, b) => a - b)).toEqual([2, 37])
  })

  it('rain falls in the street, trees stand there and nowhere else', () => {
    const roofs = roofHeights(view.spans, view.size.basements, view.size.width)
    expect([roofs[29], roofs[30], roofs[35], roofs[37]].map((height) => Math.floor(height / LEVEL_PX))).toEqual([7, 0, 0, 5])
    const moment = { standing: view.spans, groundLevel: view.size.basements } as unknown as Moment
    expect(isBuilt(moment, STREET.left, STREET.right)).toBe(false)
    expect([isBuilt(moment, STREET.left - 40, STREET.left - 10), isBuilt(moment, 40 * CELL_PX, 41 * CELL_PX)]).toEqual([true, true])
  })

  it('a queue stops at the wall of its building', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(placeRooms(view, atlas, []), view)
    const queues = [...(crowd as unknown as { queuePlaces: Map<string, { level: number; left: number; placesLeft: number; placesRight: number }> }).queuePlaces.values()]
    const upstairs = queues.filter(({ level }) => level === view.size.basements + 2)
    expect(upstairs.map(({ left, placesLeft }) => [left / CELL_PX, placesLeft])).toEqual([[2, 2], [37, 0]])
  })

  it('nobody glides from one building to the other above the street, even when time runs very fast', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(placeRooms(view, atlas, []), view)
    const at = (cell: number) => {
      const snapshot = Snapshot.forCapacity(1)
      snapshot.x[0] = cell * UNITS_PER_CELL
      snapshot.y[0] = (view.size.basements + 2) * Y_UNITS_PER_LEVEL
      snapshot.look[0] = packLook(PersonState.Walking, 0, 0)
      return snapshot
    }
    const planes = Array.from({ length: 9 }, () => new Layer())
    let tick = 0
    const body = vi.spyOn(crowd as unknown as { drawBody(...args: unknown[]): void }, 'drawBody')
    const shownFor = (previous: Snapshot, current: Snapshot, progress: number) => {
      crowd.readTick(current, 1, ++tick)
      body.mockClear()
      crowd.draw({ previous, current, progress, peopleCount: 1, area: { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 }, visibleRooms: [], night: 0, elapsed: 16, ticksPerSecond: 24, hasMotion: true, isReduced: false, planes: planes.slice(1), marks: planes[0] })
      return (body.mock.calls[0][5] as number) / CELL_PX
    }
    expect(shownFor(at(28), at(28), 1)).toBeCloseTo(28, 0)
    for (const progress of [0.1, 0.5, 0.9]) expect(Math.abs(shownFor(at(28), at(37), progress) - 37)).toBeLessThan(1)
    expect(Math.abs(shownFor(at(37), at(28), 1) - 28)).toBeLessThan(1)
  })

  it('without rubble, they are as good as new', () => {
    expect(clearedShareAt(view, 5)).toBe(1)
  })

  it('the whole view holds both', () => {
    const camera = new Camera(1366, 768, 1)
    camera.hasMotion = false
    camera.setBuilding(view)
    camera.fitTower()
    camera.update(1000)
    const [left, right] = [camera.screenOf(0, 0).x, camera.screenOf(39 * CELL_PX, 0).x]
    expect(left).toBeGreaterThanOrEqual(0)
    expect(right).toBeLessThanOrEqual(1366)
  })
})

describe('rubble', () => {
  const simulation = newTower([], { place: RUBBLE, money: 1e8 })
  const structure = new StructureView(atlas)
  const show = () => {
    const view = buildingView(simulation)
    structure.show(view)
    return { view, day: drawnOn(structure.day), outside: drawnOn(structure.outsideDay) }
  }

  it('fills each heap from end to end, and leaves the old stairwell in sight', () => {
    const { view, day } = show()
    const cells = (part: string) => day.filter(({ name }) => name?.startsWith(part)).reduce((sum, { width }) => sum + width / CELL_PX, 0)
    expect(cells('rubble.')).toBe(view.heaps!.reduce((sum, { width }) => sum + width, 0))
    const well = day.filter(({ name }) => name?.startsWith('stairwell'))
    expect(well.map(({ x, y }) => [x / CELL_PX, y / LEVEL_PX])).toEqual(Array.from({ length: 8 }, (_, step) => [28, 21 - step]))
  })

  it('makes way for a find and its light, and the building comes back to life', () => {
    const before = show()
    expect(clearedShareAt(before.view, 5)).toBe(0)
    expect(drawnOn(structure.findLight)).toEqual([])
    for (const { id } of before.view.heaps!.slice(0, 20)) expect(simulation.apply({ type: 'demolish', target: { kind: 'heap', id } })).toBeUndefined()
    const { view, day, outside } = show()
    const finds = view.heaps!.filter(({ find }) => find)
    expect(finds.length).toBeGreaterThan(0)
    expect(day.filter(({ name }) => name?.startsWith('find.') && name.endsWith('.own'))).toHaveLength(finds.length)
    expect(drawnOn(structure.findLight)).toHaveLength(finds.length)
    expect(clearedShareAt(view, 5)).toBeGreaterThan(0)
    const redAt = (drawn: Drawn[], x: number) => (drawn.find((each) => Math.abs(each.x - x) < 32)!.color & 255)
    expect(redAt(outside, 0)).toBeGreaterThan(redAt(before.outside, 0))
  })
})

describe('old fronts', () => {
  const simulation = newTower([], { place: PLACES.oldTown, money: 1e9 })
  const structure = new StructureView(atlas)
  const show = () => {
    const view = buildingView(simulation)
    structure.show(view)
    return { view, day: drawnOn(structure.day), outside: drawnOn(structure.outsideDay) }
  }
  const named = (drawn: Drawn[], part: string) => drawn.filter(({ name }) => name?.startsWith(part))
  const clear = (isChosen: (x: number) => boolean) => {
    for (const { id, x } of buildingView(simulation).heaps ?? []) if (isChosen(x)) expect(simulation.apply({ type: 'demolish', target: { kind: 'heap', id } })).toBeUndefined()
  }
  const outlines = PLACES.oldTown.outlines!
  const [, merchant, campanile] = outlines

  it('comes back from the street up, step by step', () => {
    expect([0, 0.2, 0.4, 0.6, 1].map((share) => faceOf(share, 0))).toEqual([Face.Ruin, Face.Clean, Face.Painted, Face.Shutters, Face.Flowers])
    expect(faceOf(1, 1)).toBe(Face.Flowers)
    expect(faceOf(0.5, 0)).toBeGreaterThan(faceOf(0.5, 1))
  })

  it('each building has its crown, and nothing hangs further than the eaves', () => {
    const { view, outside } = show()
    expect(named(outside, 'crown.').filter(({ name }) => name?.endsWith('.wall'))).toHaveLength(outlines.length)
    const streets = outlines.slice(1).map(({ x }, index) => [(outlines[index].x + outlines[index].width) * CELL_PX, x * CELL_PX])
    const reach = FACE_PX + EAVES_PX
    for (const [left, right] of streets) expect(outside.filter(({ x, width }) => x + width > left + reach && x < right - reach)).toEqual([])
    const camera = new Camera(1366, 768, 1)
    camera.hasMotion = false
    camera.setBuilding(view)
    camera.fitTower()
    camera.update(1000)
    expect(camera.screenOf(0, -CROWNS.spire.height).y, 'the spire is seen whole').toBeGreaterThanOrEqual(0)
  })

  it('in ruin it has no shutters, and life comes back to the building that is cleared, and to no other', () => {
    const before = show()
    const windowsOf = (drawn: Drawn[], { x, width }: Outline) => new Set(named(drawn, 'front.window').filter((each) => each.x > (x - 2) * CELL_PX && each.x < (x + width + 2) * CELL_PX).map(({ name }) => name))
    expect([...windowsOf(before.outside, merchant)]).toEqual(['front.window.0'])
    expect(linesOf(before.view)).toEqual([])
    clear((x) => x >= merchant.x && x < merchant.x + merchant.width)
    const halfway = show()
    expect([...windowsOf(halfway.outside, merchant)]).toEqual(['front.window.4'])
    expect([...windowsOf(halfway.outside, campanile)]).toEqual(['front.window.0'])
    expect(linesOf(halfway.view), 'clothes need both sides of the street').toEqual([])
    clear((x) => x >= campanile.x && x < campanile.x + campanile.width)
    const lines = linesOf(show().view)
    expect(lines.length).toBeGreaterThan(0)
    for (const { left, right } of lines) expect([left, right]).toEqual([(merchant.x + merchant.width) * CELL_PX + FACE_PX, campanile.x * CELL_PX - FACE_PX])
  })

  it('a cleared heap leaves real windows on its own cells at once, and rubble keeps its broken ones', () => {
    const [halls] = outlines
    const { view } = show()
    const level = view.size.basements + 1
    const y = (view.spans.length - 1 - level) * LEVEL_PX
    const cellsOf = (part: string, isWanted = (x: number) => x < halls.width) =>
      named(drawnOn(structure.day), part).filter((each) => each.y >= y && each.y < y + LEVEL_PX && isWanted(each.x / CELL_PX)).map(({ x }) => Math.floor(x / CELL_PX)).sort((a, b) => a - b)
    const row = view.heaps!.filter((heap) => heap.level === level && heap.x < halls.width).sort((a, b) => a.x - b.x)
    expect(cellsOf('old.window.')).toEqual([])
    expect(cellsOf('old.trim')).toEqual([])
    const target = row.slice(1, -1).find(({ id }) => {
      const world = (simulation as unknown as { world: { building: { heaps: { find?: string }[] } } }).world
      return world.building.heaps[id].find === undefined
    })!
    expect(simulation.apply({ type: 'demolish', target: { kind: 'heap', id: target.id } })).toBeUndefined()
    show()
    const own = Array.from({ length: target.width }, (_, cell) => target.x + cell)
    expect(cellsOf('old.trim')).toEqual(own)
    expect(new Set(cellsOf('old.window.'))).toEqual(new Set(own))
    // Torn plaster on the rubble of both sides, and nowhere else.
    expect(new Set(cellsOf('old.edge.'))).toEqual(new Set([target.x - 1, target.x + target.width]))
    // Nobody lives there: at night, only the lantern of a door shines.
    expect(new Set([...drawnOn(structure.night), ...drawnOn(structure.outsideNight)].flatMap(({ name = '' }) => (/^(front|old)\..*lit/.test(name) ? [name] : [])))).toEqual(new Set(['front.door.lit']))
  })

  it('from far away too, windows come back where rubble is gone', () => {
    const windowsIn = (from: number, to: number) => drawFar(buildingView(simulation)).filter(({ x, width, height }) => width === 32 && height === 34 && x >= from * CELL_PX && x < to * CELL_PX).length
    const [halls] = outlines
    const convent = outlines.at(-1)!
    expect(windowsIn(0, halls.width)).toBeGreaterThan(0)
    expect(windowsIn(convent.x, convent.x + convent.width)).toBe(0)
  })

  it('a floor with nothing left to clear has its windows outside too, whatever the rest of the building', () => {
    const [halls] = outlines
    const view = () => buildingView(simulation)
    const level = view().size.basements + 2
    expect(floorFaceAt(view(), 1, level)).toBe(Face.Ruin)
    for (const { id, x, level: own } of view().heaps ?? []) if (own === level && x < halls.width) simulation.apply({ type: 'demolish', target: { kind: 'heap', id } })
    expect(floorFaceAt(view(), 1, level)).toBe(Face.Painted)
    expect(floorFaceAt(view(), 1, level + 1)).toBe(Face.Ruin)
    expect(faceAt(view(), 1, level), 'its roof waits for the others').toBeLessThan(Face.Painted)
  })

  it('a find is on a wall without windows, between the bays of its floor', () => {
    const { view, day } = show()
    const finds = (view.heaps ?? []).filter(({ find, level }) => find && level > view.size.basements)
    expect(finds.length).toBeGreaterThan(0)
    for (const { x, width, level } of finds) {
      const [left, y] = [(x + (width - 4) / 2) * CELL_PX, (view.spans.length - 1 - level) * LEVEL_PX]
      const isOver = (each: Drawn) => each.y >= y && each.y < y + LEVEL_PX && each.x + each.width > left && each.x < left + 4 * CELL_PX
      expect(named(day, 'old.window.').filter(isOver)).toEqual([])
      expect(named(day, 'old.trim').filter(isOver).length, 'its cornice and its skirting carry on').toBeGreaterThanOrEqual(4)
    }
  })

  it('a spire holds the machinery of the elevators', () => {
    expect(simulation.apply({ type: 'buildShaft', kind: 'standard', x: campanile.x + campanile.width - 2, bottom: 0, top: campanile.floors, cars: 1 })).toBeUndefined()
    expect(simulation.apply({ type: 'buildShaft', kind: 'standard', x: merchant.x + merchant.width - 2, bottom: 0, top: merchant.floors, cars: 1 })).toBeUndefined()
    expect(named(show().outside, 'oldTown.shaft.standard.top').map(({ x }) => Math.floor(x / CELL_PX))).toEqual([merchant.x + merchant.width - 2])
  })

  it('a cleared heap raises dust, but nothing moves for those who asked for less motion', () => {
    const life = new RuinLife(atlas)
    const before = buildingView(simulation)
    life.show(before, 0)
    const left = before.heaps!.find(({ find }) => !find)!
    expect(simulation.apply({ type: 'demolish', target: { kind: 'heap', id: left.id } })).toBeUndefined()
    const view = buildingView(simulation)
    const area = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 }
    const picturesAt = (now: number, hasMotion: boolean) => {
      life.draw({ view, area, tick: 20 * 60 + 30, now, elapsed: 100, night: 0.6, cloudCover: 0, hasMotion })
      return JSON.stringify([drawnOn(life.behind), drawnOn(life.front)])
    }
    life.show(view, 1000)
    const moving = [1100, 1200].map((now) => picturesAt(now, true))
    expect(moving[0]).not.toEqual(moving[1])
    life.show(view, 2000)
    const still = [2100, 2200].map((now) => picturesAt(now, false))
    expect(still[0]).toEqual(still[1])
    expect(still[0]).not.toContain('bat.')
  })

  it('no dust shines in the sun while it rains', () => {
    const life = new RuinLife(atlas)
    const view = buildingView(simulation)
    life.show(view, 0)
    const drawnUnder = (cloudCover: number) => {
      life.draw({ view, area: { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 }, tick: 15 * 60, now: 100, elapsed: 0, night: 0, cloudCover, hasMotion: true })
      return drawnOn(life.behind).length
    }
    expect(drawnUnder(1)).toBeLessThan(drawnUnder(0))
  })
})

describe('the plan', () => {
  it('keeps room for the crowns, and a finger still finds its floor', () => {
    const view = viewOf(PLACES.oldTown)
    const levels = view.spans.length
    expect(planLevels(view)).toBeGreaterThan(levels)
    expect(planLevels(viewOf(PLACES.city))).toBe(viewOf(PLACES.city).spans.length)
    const share = (planLevels(view) - 0.5) / planLevels(view)
    expect(levelOnPlan(view, share)).toBeCloseTo(0)
  })

  it('is wide where the ground is, and only there', () => {
    expect(Object.values(PLACES).filter(isWideGround).map(({ id }) => id)).toEqual(['oldTown'])
  })

  it('tells what is on screen from left to right and from top to bottom', () => {
    const view = viewOf(PLACE)
    const camera = new Camera(640, 320, 1)
    camera.hasMotion = false
    camera.setBuilding(view)
    camera.centerOn(50, 11, 1)
    camera.update(1000)
    const { visible } = layoutPlan(200, 88, { view, problems: [] }, camera)
    expect(visible).toEqual({ x: 80, y: expect.closeTo(32), width: 40, height: expect.closeTo(20) })
  })
})
