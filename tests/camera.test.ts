import { describe, expect, it } from 'vitest'
import { PLACES } from '../src/data/places.ts'
import { Camera } from '../src/render/camera.ts'

const FRAME_MS = 1000 / 60
const PHONE = { width: 360, height: 645, density: 3 }
const DESKTOP = { width: 1600, height: 960, density: 1 }
/** Around the whole tower, the labels need room on the right: the free area changes as soon as it is shown. */
const INSETS = { normal: { top: 40, right: 0, bottom: 50, left: 28 }, whole: { top: 40, right: 162, bottom: 50, left: 38 } }

/** A camera and the interface around it, one frame at a time. */
function show({ width, height, density }: typeof PHONE, tower: { cells: number; floors: number }) {
  const camera = new Camera(width, height, density)
  const size = PLACES.city
  const spans = Array.from({ length: size.floors + size.basements }, (_, level) => (level >= size.basements && level < size.basements + tower.floors ? [{ start: 0, end: tower.cells }] : []))
  let now = 1000
  let shownWhole: boolean | undefined
  const zooms: number[] = []
  const wait = (frames: number) => {
    for (let frame = 0; frame < frames; frame++) {
      now += FRAME_MS
      camera.update(now)
      zooms.push(camera.zoom)
      if (camera.isWholeTower === shownWhole) continue
      shownWhole = camera.isWholeTower
      camera.setInsets(shownWhole ? INSETS.whole : INSETS.normal)
    }
  }
  const pinch = (factor: number, steps: number) => {
    for (let step = 0; step < steps; step++) {
      camera.zoomAt(factor, width / 2, height / 2, now)
      wait(1)
    }
  }
  camera.setBuilding({ size, spans })
  camera.showGround(tower.cells / 2)
  wait(1)
  return { camera, zooms, wait, pinch, devicePixels: () => camera.zoom * density }
}

const TOWERS = [{ cells: 14, floors: 4 }, { cells: 20, floors: 12 }, { cells: 56, floors: 20 }, { cells: 40, floors: 40 }, { cells: 56, floors: 90 }]

describe.each(TOWERS)('a tower of $cells cells and $floors floors', (tower) => {
  it('never zooms back in by itself while fingers push it out', () => {
    const { camera, zooms, wait, pinch } = show(PHONE, tower)
    camera.hold(true)
    pinch(0.96, 120)
    wait(30)
    expect(zooms.filter((zoom, index) => index > 0 && zoom > zooms[index - 1])).toEqual([])
    expect(camera.isWholeTower).toBe(false)
  })

  it('stands still at the smallest zoom while the fingers tremble, and follows them as soon as they spread', () => {
    const { camera, zooms, pinch } = show(PHONE, tower)
    camera.hold(true)
    pinch(0.96, 120)
    const start = zooms.length
    for (let shake = 0; shake < 30; shake++) pinch(shake % 2 ? 1.01 : 1 / 1.01, 1)
    expect(new Set(zooms.slice(start - 1)).size).toBe(1)
    pinch(1.02, 5)
    expect(camera.zoom).toBeGreaterThan(zooms[start] * 1.04)
  })

  it('settles once on the whole tower when the fingers leave', () => {
    const { camera, zooms, wait, pinch } = show(PHONE, tower)
    camera.hold(true)
    pinch(0.96, 120)
    camera.hold(false)
    wait(120)
    expect(camera.isWholeTower).toBe(true)
    expect(zooms.filter((zoom, index) => index > 0 && zoom > zooms[index - 1])).toEqual([])
    const [last] = zooms.slice(-1)
    camera.hold(true)
    pinch(0.99, 20)
    camera.hold(false)
    wait(60)
    expect([camera.zoom, camera.isWholeTower]).toEqual([last, true])
  })

  it('stays whole when a wheel goes on zooming out', () => {
    const { camera, zooms, wait } = show(DESKTOP, tower)
    for (let notch = 0; notch < 20; notch++) {
      camera.zoomAt(1 / 1.35, 800, 480, 1000 + zooms.length * FRAME_MS)
      wait(notch % 2 ? 4 : 14)
    }
    wait(60)
    expect(camera.isWholeTower).toBe(true)
    expect(zooms.filter((zoom, index) => index > 0 && zoom > zooms[index - 1] * 1.0001)).toEqual([])
  })
})

describe('a wheel that zooms little by little', () => {
  const tower = { cells: 56, floors: 40 }

  it('goes one step further at each small turn, and never comes back', () => {
    const { camera, zooms, wait } = show(DESKTOP, tower)
    const [start] = zooms.slice(-1)
    for (const gap of [40, 40, 14, 15, 16, 18, 14, 14]) {
      camera.zoomAt(1.03, 800, 480, 1000 + zooms.length * FRAME_MS, true)
      wait(gap)
    }
    wait(60)
    expect(camera.zoom).toBeGreaterThan(start * 2)
    expect(zooms.filter((zoom, index) => index > 0 && zoom < zooms[index - 1] * 0.9999)).toEqual([])
  })

  it('leaves the whole tower too', () => {
    const { camera, zooms, wait } = show(DESKTOP, tower)
    camera.fitTower()
    wait(80)
    const [whole] = zooms.slice(-1)
    camera.zoomAt(1.03, 800, 480, 1000 + zooms.length * FRAME_MS, true)
    wait(60)
    expect(camera.isWholeTower).toBe(false)
    expect(camera.zoom).toBeGreaterThan(whole)
  })
})

describe('the step under one device pixel', () => {
  const large = { cells: 56, floors: 40 }

  it('stands between the smallest crisp one and the whole tower, both ways', () => {
    const { camera, wait, devicePixels } = show(PHONE, large)
    const seen: (number | 'whole')[] = []
    for (const direction of [-1, -1, -1, 1, 1] as const) {
      camera.zoomBySteps(direction)
      wait(120)
      seen.push(camera.isWholeTower ? 'whole' : +devicePixels().toFixed(3))
    }
    expect(seen).toEqual([1, 0.5, 'whole', 0.5, 1])
  })

  it('holds the view after a pinch, with painted rooms, and comes back from a save', () => {
    const { camera, wait, pinch, devicePixels } = show(PHONE, large)
    camera.hold(true)
    while (devicePixels() > 0.56) pinch(0.97, 1)
    camera.hold(false)
    wait(120)
    expect([devicePixels(), camera.farShare, camera.isWholeTower]).toEqual([0.5, 0, false])
    const saved = camera.place
    camera.showGround(20)
    camera.showPlace(saved)
    expect(devicePixels()).toBe(0.5)
  })

  it('is left out where a crisp step shows everything, and on a computer', () => {
    for (const [screen, tower] of [[PHONE, TOWERS[1]], [DESKTOP, large]] as const) {
      const { camera, wait, devicePixels } = show(screen, tower)
      while (devicePixels() > 1.01) {
        camera.zoomBySteps(-1)
        wait(120)
      }
      camera.zoomBySteps(-1)
      wait(120)
      expect(camera.isWholeTower).toBe(true)
    }
  })
})

it('finishes a change of zoom while the view is moved', () => {
  const { camera, wait, devicePixels } = show(PHONE, { cells: 56, floors: 40 })
  camera.zoomBySteps(-1)
  wait(3)
  camera.moveBy(10, 0)
  wait(120)
  expect(devicePixels()).toBe(1)
})
