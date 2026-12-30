import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { expect, it, vi } from 'vitest'
import { NOVELTY_TEXTS } from '../src/data/guideTexts.ts'
import { PLACES, type Outline, type Place } from '../src/data/places.ts'
import { REQUEST_TEXTS } from '../src/data/requestTexts.ts'
import { UNREACHABLE_TEXTS } from '../src/data/texts.ts'
import type { Game } from '../src/game.ts'
import { Camera } from '../src/render/camera.ts'
import type { Problem, ViewApi } from '../src/render/viewApi.ts'
import type { Command, Target } from '../src/sim/commands.ts'
import { guideView } from '../src/sim/guide.ts'
import { openTrouble } from '../src/sim/requests.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { at } from '../src/sim/time.ts'
import type { Traffic } from '../src/sim/traffic.ts'
import RoomProblems from '../src/ui/content/RoomProblems.vue'
import { provideUi } from '../src/ui/context.ts'
import { useGuide } from '../src/ui/guide/guide.ts'
import { useProblems } from '../src/ui/problems.ts'
import { ShaftResizer } from '../src/ui/shaftResizer.ts'
import type { GameStatus } from '../src/worker/protocol.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { newTower, room, runTo } from './towers.ts'

// They read the browser as soon as they are loaded.
vi.mock('../src/storage/settings.ts', () => ({ settings: { reduceMotion: true } }))
vi.mock('../src/ui/layout.ts', () => ({ layout: { kind: 'desktop', isLandscape: false } }))

/** Two buildings of the same height, across a street of one cell: the floors of one are not those of the other. */
const OUTLINES: Outline[] = [{ x: 0, width: 40, floors: 19, basements: 0, doorX: 9 }, { x: 41, width: 40, floors: 19, basements: 0, doorX: 60 }]
const PAIR: Place = { ...PLACES.sea, hasSeasons: false, width: 81, floors: 20, basements: 0, hallX: 5, outlines: OUTLINES }

const lift = (x: number, top: number, kind: 'standard' | 'service' | 'express' = 'standard', bottom = 0): Command => ({ type: 'buildShaft', kind, x, bottom, top, cars: 1 })
const inPair = (commands: Command[]) => newTower(commands, { place: PAIR, star: 5 })
const roomAt = ({ world }: Simulation, x: number) => world.building.rooms.findLast((each) => each.x === x)!

/** What is read of a component, or done with it, in front of this game. */
function show(simulation: Simulation, component: Component, props: object, { status = {}, view = {}, game = {} }: { status?: Partial<GameStatus>; view?: object; game?: object } = {}): Promise<string> {
  const context = {
    game: { status: { value: { ...gameStatus(simulation, undefined, 'none'), ...status } }, building: { value: buildingView(simulation) }, ui: { newRequests: [] }, ...game } as unknown as Game,
    view: { problems: { value: [] }, repairs: { value: [] }, input: { value: 'mouse' }, ...view } as unknown as ViewApi,
    lookAt: (move: () => void) => move(),
  }
  return renderToString(createSSRApp({
    setup() {
      provideUi(context as unknown as Parameters<typeof provideUi>[0])
      return () => h(component, props)
    },
  }))
}
const detailOf = (simulation: Simulation, id: number) => gameStatus(simulation, { kind: 'room', id }, 'none').detail

it('the sheet of a room tells the power cut of its own building only', async () => {
  const simulation = inPair([lift(20, 4), lift(61, 4), room('cafe', 24, 2), room('cafe', 65, 2)])
  runTo(simulation, 1, at(12))
  const [left, right] = [roomAt(simulation, 24), roomAt(simulation, 65)]
  openTrouble(simulation.world, (simulation as unknown as { traffic: Traffic }).traffic, 'powerCut', { room: right.id, level: right.level })
  const sheet = ({ id }: { id: number }) => show(simulation, RoomProblems, { detail: detailOf(simulation, id) })
  const { title } = REQUEST_TEXTS.powerCut
  const words = (await sheet(right)).replace(/<[^>]*>/g, ' ')
  expect(await show(simulation, RoomProblems, { detail: detailOf(simulation, left.id) })).not.toContain('class="incident"')
  expect(words.length, title).toBeGreaterThan(20)
  expect(await sheet(right)).toContain('class="incident"')
})

it('the service elevator of another building is no reason why nobody comes', async () => {
  const simulation = inPair([lift(20, 4), lift(61, 4, 'service'), room('office', 24, 6), room('office', 65, 3)])
  simulation.refresh()
  const sheet = (x: number) => show(simulation, RoomProblems, { detail: detailOf(simulation, roomAt(simulation, x).id) })
  expect(await sheet(65)).toContain(UNREACHABLE_TEXTS.staffOnly)
  simulation.apply({ type: 'resizeShaft', shaft: 1, bottom: 0, top: 6 })
  expect(await sheet(24)).toContain(UNREACHABLE_TEXTS.nothing)
})

it('an express elevator that is pulled needs a hall of its own building', () => {
  const simulation = inPair([room('hall', 5, 15), lift(20, 16, 'express'), lift(61, 16, 'express')])
  const building = buildingView(simulation)
  const camera = new Camera(1366, 768, 1)
  const game = { building: { value: building }, ui: {}, quote: () => new Promise(() => {}) } as unknown as Game
  const isWithoutHall = (shaft: number) => {
    const resizer = new ShaftResizer(game, camera, () => {})
    resizer.pull({ shaft, end: 'top', offset: 0 }, ((building.size.floors - 16) * 64 - camera.y) * camera.zoom)
    return [resizer.pulled.value?.top, resizer.pulled.value?.isWithoutHall]
  }
  expect([isWithoutHall(0), isWithoutHall(1)]).toEqual([[15, false], [15, true]])
})

it('people who wait too long lead to an elevator of their own building', async () => {
  const simulation = inPair([lift(38, 4), lift(48, 4)])
  const selected: (Target | undefined)[] = []
  // Beside the wall, across the street from the nearest elevator.
  const problem = { key: 'queue/2/48', kind: 'wait', x: 42, level: 2, floor: 2 } as Problem
  await show(simulation, { setup: () => (useProblems().show(problem), () => '') }, {}, { view: { showProblem: () => {} }, game: { openPanel: () => {}, select: (target: Target) => selected.push(target) } })
  expect(selected).toEqual([{ kind: 'shaft', id: 1 }])
})

it('Odette never stretches an elevator towards a room of another building', () => {
  const simulation = Simulation.create({ ...defaultConfig(3), place: PAIR, money: 10_000_000 })
  for (const command of [lift(20, 3), room('office', 65, 5)]) expect(simulation.apply(command)).toBeUndefined()
  expect(guideView(simulation.world)).toMatchObject({ step: 'tenants', strandedFloor: undefined })
  expect(simulation.apply(room('office', 24, 6))).toBeUndefined()
  expect(guideView(simulation.world)).toMatchObject({ step: 'tenants', strandedFloor: 6 })
})

it('Odette tells what the town of this very place gives for a find', async () => {
  expect(NOVELTY_TEXTS.finds.body, 'no amount in the text').not.toMatch(/\d/)
  let told: string | undefined
  const status = { place: 'oldTown', guide: { note: 'finds', isStopped: false } } as Partial<GameStatus>
  await show(inPair([]), { setup: () => ((told = useGuide().card.value?.todo), () => '') }, {}, { status })
  expect(told?.replace(/\s/g, ' ')).toContain(`pour ${PLACES.oldTown.finds!.gift.toLocaleString('fr-FR').replace(/\s/g, ' ')} €.`)
})
