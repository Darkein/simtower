import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SavedGame } from '../src/storage/saves.ts'
import type { FromWorker, GameStatus, ToWorker } from '../src/worker/protocol.ts'

const stored: SavedGame[] = []
vi.mock('../src/storage/saves.ts', () => ({
  replaceAutoSave: async () => true,
  writeSave: async (_: string, game: SavedGame) => stored.push(game),
}))

let sent: FromWorker[]
const post = (data: ToWorker) => (globalThis.onmessage as (event: { data: ToWorker }) => void)({ data })
const lastStatus = (): GameStatus => sent.findLast((message) => message.type === 'status')!.status

beforeEach(async () => {
  sent = []
  stored.length = 0
  vi.resetModules()
  // The loop of the worker never ends.
  vi.useFakeTimers()
  vi.stubGlobal('onmessage', null)
  vi.stubGlobal('postMessage', (message: FromWorker) => sent.push(message))
  await import('../src/worker/simWorker.ts')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const start = (isDemanding?: boolean) => post({ type: 'newGame', seed: 1, place: 'city', hasTutorial: false, isDemanding, autoSavedAt: undefined })
async function save(): Promise<SavedGame> {
  post({ type: 'store', id: 1, slot: 'slot1', view: { x: 0, level: 0, zoom: 1, isWholeTower: false }, speed: 1 })
  await vi.waitFor(() => expect(sent.some(({ type }) => type === 'stored')).toBe(true))
  return stored.at(-1)!
}

it('a new game is relaxed unless it is asked otherwise', async () => {
  start()
  expect(lastStatus().isDemanding).toBe(false)
  expect((await save()).summary.isDemanding).toBeFalsy()
})

it('a demanding game says it in its status and in the list of the saves, until it is relaxed', async () => {
  start(true)
  expect(lastStatus().isDemanding).toBe(true)
  const { summary, data, checksum } = await save()
  expect(summary.isDemanding).toBe(true)
  post({ type: 'command', id: 2, command: { type: 'relax' } })
  expect(sent).toContainEqual({ type: 'commandResult', id: 2, error: undefined })
  expect(lastStatus().isDemanding).toBe(false)
  post({ type: 'loadGame', data, checksum, autoSavedAt: undefined })
  expect(lastStatus().isDemanding).toBe(true)
})
