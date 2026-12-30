import type { PlaceId } from '../data/places.ts'
import type { SaveData } from '../sim/save.ts'
import { storageName } from './storageName.ts'

/** `previous` keeps the last game that was left for another one, `unopened` an automatic save that could not be opened. */
export const SAVE_SLOTS = ['auto', 'previous', 'unopened', 'slot1', 'slot2', 'slot3'] as const
export type SaveSlot = (typeof SAVE_SLOTS)[number]

/** Where the player was looking: the middle of what can be seen, in cells and levels. */
export interface SavedView {
  x: number
  level: number
  zoom: number
  isWholeTower: boolean
}

export interface SavedGame {
  data: SaveData
  checksum: string
  savedAt: number
  summary: { tick: number; star: number; money: number; population: number; place?: PlaceId; isDemanding?: boolean }
  /** Missing in the saves of the first versions, like the speed. */
  view?: SavedView
  speed?: number
}

const STORE = 'saves'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(storageName('tower-game'), 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<Result>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<Result>): Promise<Result> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, mode)
    const request = action(transaction.objectStore(STORE))
    transaction.oncomplete = () => {
      database.close()
      resolve(request.result)
    }
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

export const writeSave = (slot: SaveSlot, game: SavedGame) => run('readwrite', (store) => store.put(game, slot))
export const readSave = (slot: SaveSlot) => run<SavedGame | undefined>('readonly', (store) => store.get(slot))

/** Refuses when another tab has saved since `knownSavedAt`, the date of the last automatic save this tab has read or written. */
export async function replaceAutoSave(game: SavedGame, knownSavedAt: number | undefined): Promise<boolean> {
  let isReplaced = false
  await run<SavedGame | undefined>('readwrite', (store) => {
    const request = store.get('auto')
    request.onsuccess = () => {
      if (request.result && request.result.savedAt !== knownSavedAt) return
      store.put(game, 'auto')
      isReplaced = true
    }
    return request
  })
  return isReplaced
}

/** The next automatic save will not erase it, and another version of the game may open it. */
export const setAutoSaveAside = (game: SavedGame) => run('readwrite', (store) => {
  store.put(game, 'unopened')
  return store.delete('auto')
})

export async function listSaves(): Promise<Record<SaveSlot, SavedGame | undefined>> {
  const games = await Promise.all(SAVE_SLOTS.map(readSave))
  return Object.fromEntries(SAVE_SLOTS.map((slot, index) => [slot, games[index]])) as Record<SaveSlot, SavedGame | undefined>
}
