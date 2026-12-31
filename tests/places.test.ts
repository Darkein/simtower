import { describe, expect, it } from 'vitest'
import { PLACES, PLACE_IDS, type PlaceId } from '../src/data/places.ts'
import type { Brush } from '../src/render/places/brush.ts'
import frames from '../src/render/places/frames.json'
import { SKY_BANDS, inkNumbers } from '../src/render/places/inks.ts'
import { InkColors, hourShares, lampLevel, weatherOf, type Weather } from '../src/render/places/light.ts'
import { snapEdge } from '../src/render/places/quadMesh.ts'
import { drawHeavens, type Moment } from '../src/render/places/scenery.ts'
import { SCENES } from '../src/render/places/scenes.ts'
import { Viewpoint } from '../src/render/places/viewpoint.ts'
import { drawWeather, roofHeights } from '../src/render/places/weather.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import { Terrain } from '../tools/art/places/terrain.ts'

const WIDTH = 1600
const HEIGHT = 960

/** Remembers what is drawn and refuses the names that are not in the sheet. */
class ListBrush implements Brush {
  readonly drawn: { name: string; x: number; y: number }[] = []
  private readonly frames: Record<string, number[]>
  private readonly inks: Map<string, number>

  constructor(place: PlaceId) {
    this.frames = (frames as unknown as Record<PlaceId, Record<string, number[]>>)[place]
    this.inks = inkNumbers(place)
  }

  picture(name: string, x: number, y: number): void {
    if (!this.frames[name]) throw new Error(`Unknown picture: ${name}`)
    this.drawn.push({ name, x, y })
  }

  fill(ink: string, x: number, y: number): void {
    if (!this.inks.has(ink)) throw new Error(`Unknown ink: ${ink}`)
    this.drawn.push({ name: ink, x, y })
  }

  sizeOf(name: string): { width: number; height: number } {
    if (!this.frames[name]) throw new Error(`Unknown picture: ${name}`)
    const [, , width, height] = this.frames[name]
    return { width, height }
  }
}

function momentOf(place: PlaceId, zoom: number, middleFloor: number, tick: number, side = 0): Moment {
  const size = PLACES[place]
  const camera = { x: size.width * 16 + side - WIDTH / zoom / 2, y: (size.floors - middleFloor) * 64 - HEIGHT / zoom / 2, zoom }
  return { view: new Viewpoint(camera, size, WIDTH, HEIGHT, 230), tick, motion: 123_456, calmMotion: 123_456, season: 'high', standing: [], groundLevel: size.basements }
}

describe.each(PLACE_IDS)('%s', (place) => {
  it('only draws pictures and inks of its sheet, everywhere and at any hour', () => {
    const { floors, basements } = PLACES[place]
    for (const zoom of [0.15, 0.5, 1, 3]) {
      for (const floor of [-basements, 0, floors / 2, floors]) {
        for (const tick of [at(3), at(7), at(13), at(20), at(23)]) {
          for (const side of [-4000, 0, 4000]) {
            for (const season of ['high', 'low'] as const) {
              const brush = new ListBrush(place)
              const moment = { ...momentOf(place, zoom, floor, tick, side), season }
              SCENES[place].drawBackdrop(brush, moment)
              SCENES[place].drawStreet(brush, moment)
              expect(brush.drawn.length).toBeLessThan(2600)
              expect(brush.drawn.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true)
            }
          }
        }
      }
    }
  })

  it('draws the far lane before the near lane', () => {
    const brush = new ListBrush(place)
    SCENES[place].drawStreet(brush, momentOf(place, 0.5, 4, at(12)))
    const wheels = brush.drawn.filter(({ name }) => name.startsWith('vehicle/')).map(({ name, y }) => y + brush.sizeOf(name).height * 0.5)
    expect(wheels.length).toBeGreaterThan(3)
    expect(wheels).toEqual(wheels.toSorted((a, b) => a - b))
  })

  it('has no vehicle tall enough to hide the queue and the picket of the hall', () => {
    const LOW_PX = 44
    for (const side of [-4000, 0, 4000]) {
      const brush = new ListBrush(place)
      SCENES[place].drawStreet(brush, momentOf(place, 0.5, 4, at(12), side))
      const heights = brush.drawn.filter(({ name }) => name.startsWith('vehicle/')).map(({ name }) => brush.sizeOf(name).height)
      expect(Math.max(...heights)).toBeLessThanOrEqual(LOW_PX)
    }
  })

  it('changes its light without any jump', () => {
    const colors = new InkColors(place)
    const at = (tick: number) => {
      colors.update({ tick, glintTurns: 0, season: undefined, weather: undefined })
      return colors.bytes.slice()
    }
    let before = at(TICKS_PER_DAY - 1)
    for (let tick = 0; tick < TICKS_PER_DAY; tick++) {
      const now = at(tick)
      expect(Math.max(...now.map((value, index) => Math.abs(value - before[index])))).toBeLessThan(16)
      before = now
    }
  })
})

it('always shares the light between the hours', () => {
  for (let tick = 0; tick < TICKS_PER_DAY; tick++) expect(hourShares(tick).reduce((sum, share) => sum + share)).toBeCloseTo(1)
  expect(hourShares(at(12))).toEqual([0, 0, 1, 0])
})

it('keeps the street lamps on after midnight', () => {
  expect(lampLevel('lamps', at(1))).toBe(1)
  expect(lampLevel('lamps', at(12))).toBe(0)
})

it('keeps the whole wall behind the tower at every zoom', () => {
  const wallWidth = new ListBrush('city').sizeOf('backWall').width
  const pieces = (PLACES.city.width * 32) / wallWidth
  for (let zoom = 0.2; zoom < WIDTH / (PLACES.city.width * 32); zoom += 0.0013) {
    const brush = new ListBrush('city')
    SCENES.city.drawBackdrop(brush, momentOf('city', zoom, 3, at(12)))
    expect(brush.drawn.filter(({ name }) => name === 'backWall'), `zoom ${zoom}`).toHaveLength(pieces)
  }
})

it('lets rain and snow fall outside the building only', () => {
  const { floors, basements, width } = PLACES.city
  const standing = Array.from({ length: floors + basements }, (_, level) => (level < basements + 6 ? [{ start: 20, end: 36 }] : []))
  const roofs = roofHeights(standing, basements, width)
  for (const kind of ['rain', 'storm'] as Exclude<Weather, undefined>[]) {
    for (const zoom of [0.5, 1, 2]) {
      const { view } = momentOf('city', zoom, 3, at(12))
      const brush = new ListBrush('city')
      drawWeather(brush, view, kind, 1, 98_765, roofs)
      const roof = view.worldY(6 * 64)
      const isInside = ({ x, y }: { x: number; y: number }) => x > view.worldX(20 * 32) + 8 && x < view.worldX(36 * 32) - 8 && y > roof
      expect(brush.drawn.length).toBeGreaterThan(40)
      expect(brush.drawn.filter(isInside)).toEqual([])
    }
  }
})

it('repeats the mountains sideways without a step at the joint', () => {
  const [width, depth] = [400, 120]
  const terrain = new Terrain(width, depth, 1)
  terrain.crest([{ x: 0, z: 90, height: 60 }, { x: 180, z: 80, height: 110 }, { x: 400, z: 90, height: 60 }], { steep: 0.9, gentle: 0.9, reach: 30, couloirs: 0.1 }, { every: 60, length: 90, fall: 0.8, branches: 1 })
  const stepAt = (x: number) => Math.max(...Array.from({ length: depth }, (_, z) => Math.abs(terrain.heightAt(x, z) - terrain.heightAt(x - 1, z))))
  const steps = Array.from({ length: width - 1 }, (_, index) => stepAt(index + 1))
  expect(stepAt(width)).toBeLessThanOrEqual(Math.max(...steps))
  expect(Math.max(...steps)).toBeGreaterThan(0)
})

it.each([1, 2.25, 2.625, 2.8125, 3.5])('leaves no line between the bands of the sky, wherever the camera is (%s device pixels)', (density) => {
  const edges: { top: number; bottom: number }[] = []
  const brush: Brush = {
    picture() {},
    sizeOf: () => ({ width: 1, height: 1 }),
    fill: (ink, _x, y, _width, height) => void (ink.startsWith('sky') && edges.push({ top: snapEdge(y, density), bottom: snapEdge(y + height, density) })),
  }
  for (const step of [1, 2, 3, 4]) for (let y = 0; y < 1500; y += 7.37) for (const band of [17, 22, 26]) {
    edges.length = 0
    const view = new Viewpoint({ x: 0, y, zoom: step / density }, PLACES.city, 412, 892, 230, density)
    drawHeavens(brush, { view, tick: 0 } as Moment, { up: 0, band })
    expect(edges).toHaveLength(SKY_BANDS + 1)
    // The first band is empty when the horizon is high.
    expect(edges.slice(2).filter(({ top }, index) => top !== edges[index + 1].bottom), `zoom ${step}, y ${y}, bands of ${band}`).toEqual([])
  }
})

it('makes the hot air of the desert tremble by day only, and never without motion', () => {
  const placesOfStrips = (tick: number, calmMotion: number) => {
    const brush = new ListBrush('desert')
    SCENES.desert.drawBackdrop(brush, { ...momentOf('desert', 1, 4, tick), motion: calmMotion, calmMotion })
    return new Set(brush.drawn.filter(({ name }) => name.startsWith('mesas/')).map(({ x }) => ((x % 1500) + 1500) % 1500)).size
  }
  expect(placesOfStrips(at(13), 123_456)).toBeGreaterThan(20)
  expect(placesOfStrips(at(23), 123_456)).toBe(1)
  expect(placesOfStrips(at(13), 0)).toBe(1)
})

it('sends up near and far balloons once the sun is high, and lands them all before the night', () => {
  const balloonsAt = (tick: number) => {
    const brush = new ListBrush('desert')
    SCENES.desert.drawBackdrop(brush, { ...momentOf('desert', 0.35, 20, tick), motion: 40_000, calmMotion: 0 })
    return new Set(brush.drawn.map(({ name }) => name.split('/')[0]).filter((name) => /balloon/i.test(name)))
  }
  for (const time of [at(5, 50), at(7), at(8, 20), at(22, 20), at(2)]) expect(balloonsAt(time), `${time}`).toEqual(new Set())
  for (const time of [at(12), at(20, 20)]) expect(balloonsAt(time), `${time}`).toEqual(new Set(['tinyBalloon', 'farBalloon', 'balloon']))
})

describe('a town of several buildings', () => {
  const town = PLACES.oldTown
  const groundFloor = town.outlines!.map(({ x, width }) => ({ start: x, end: x + width }))
  const standing = Array.from({ length: town.floors + town.basements }, (_, level) => (level === town.basements ? groundFloor : []))
  const drawnAt = (zoom: number, draw: 'drawBackdrop' | 'drawStreet' = 'drawBackdrop', side = 0) => {
    const brush = new ListBrush('oldTown')
    const moment = { ...momentOf('oldTown', zoom, 4, at(12), side), standing }
    SCENES.oldTown[draw](brush, moment)
    return { brush, view: moment.view }
  }

  it('shows an old street in each gap between two buildings, and nowhere else', () => {
    const { brush, view } = drawnAt(0.2)
    const middles = brush.drawn.filter(({ name }) => name.startsWith('alley/')).map(({ name, x }) => (x - view.worldX(0)) / view.zoom / 32 + brush.sizeOf(name).width / 64)
    expect(middles.map((middle) => Math.round(middle * 10) / 10)).toEqual(groundFloor.slice(1).map(({ start }, index) => (start + groundFloor[index].end) / 2))
  })

  it('keeps the hills under the roofs when the whole town is seen, even as a strip', () => {
    for (const zoom of [0.058, 0.2, 0.28]) {
      const { brush, view } = drawnAt(zoom)
      const highest = view.worldY((town.outlines![2].floors + 1) * 64)
      for (const name of ['farHills', 'hills']) expect(Math.min(...brush.drawn.filter((picture) => picture.name === name).map(({ y }) => y)), `${name} at ${zoom}`).toBeGreaterThan(highest)
    }
  })

  it('keeps what lies under the town below its cellars, and smaller than the town on a phone', () => {
    for (const zoom of [0.058, 0.2, 0.28, 0.5, 1]) {
      const { brush, view } = drawnAt(zoom)
      const depths = brush.drawn.find(({ name }) => name === 'undertown')!
      expect(depths.y, `at ${zoom}`).toBeGreaterThan(view.worldY(-town.basements * 64) - 1)
    }
    const moment = { ...momentOf('oldTown', 0.058, 4, at(12)), standing }
    const dense = new Viewpoint({ x: 0, y: 0, zoom: 0.058 }, town, 393, 852, 200, 2)
    expect([dense.scale, dense.smallScale]).toEqual([1, 0.5])
    expect(moment.view.smallScale).toBe(1)
  })

  it('lets no cellar cut what is buried beside it', () => {
    const cellars = standing.map((spans, level) => (level < town.basements ? town.outlines!.filter(({ basements }) => town.basements - level <= basements).map(({ x, width }) => ({ start: x, end: x + width })) : spans))
    let count = 0
    for (const side of [-3000, -1500, 0, 1500, 3000]) {
      const brush = new ListBrush('oldTown')
      const { view, ...moment } = momentOf('oldTown', 1, 0, at(12), side)
      SCENES.oldTown.drawBackdrop(brush, { ...moment, view, standing: cellars })
      for (const { name, x, y } of brush.drawn.filter((picture) => picture.name.startsWith('relic/'))) {
        count++
        const [left, right] = [x - view.worldX(0), x - view.worldX(0) + brush.sizeOf(name).width]
        for (const { x: start, width, basements } of town.outlines!) {
          const isBeside = right <= start * 32 - 40 || left >= (start + width) * 32 + 40
          expect(isBeside || y >= view.worldY(-basements * 64), `${name} near ${start}`).toBe(true)
        }
      }
    }
    expect(count).toBeGreaterThan(3)
  })

  it('puts no lamp in front of a building', () => {
    for (const side of [-3600, 0, 3600]) {
      const { brush, view } = drawnAt(0.5, 'drawStreet', side)
      const lamps = brush.drawn.filter(({ name }) => name === 'lamp')
      expect(lamps.length > 0).toBe(side !== 0)
      expect(lamps.some(({ x }) => x > view.lotLeft - 32 * view.zoom && x < view.lotRight)).toBe(false)
    }
  })
})

it('rains now and then in the old town, on an afternoon and never at night', () => {
  const rainy = Array.from({ length: 30 * 24 }, (_, hour) => hour * 60 + 30).filter((tick) => weatherOf('oldTown', tick, false) === 'rain')
  expect(new Set(rainy.map((tick) => Math.floor(tick / TICKS_PER_DAY))).size).toBe(6)
  expect(rainy.every((tick) => tick % TICKS_PER_DAY > at(14) && tick % TICKS_PER_DAY < at(18))).toBe(true)
})
