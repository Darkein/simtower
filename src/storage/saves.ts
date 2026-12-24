import type { PlaceId } from '../data/places.ts'
import type { SaveData } from '../sim/save.ts'

/** `previous` keeps the last game that was left for another one. */
export const SAVE_SLOTS = ['auto', 'previous', 'slot1', 'slot2', 'slot3'] as const
export type SaveSlot = (typeof SAVE_SLOTS)[number]

export interface SavedGame {
  data: SaveData
  checksum: string
  savedAt: number
  summary: { tick: number; star: number; money: number; population: number; place?: PlaceId }
}

const STORE = 'saves'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('tower-game', 1)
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

export async function listSaves(): Promise<Record<SaveSlot, SavedGame | undefined>> {
  const games = await Promise.all(SAVE_SLOTS.map(readSave))
  return Object.fromEntries(SAVE_SLOTS.map((slot, index) => [slot, games[index]])) as Record<SaveSlot, SavedGame | undefined>
}
