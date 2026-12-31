import type { Shaft } from './shaft.ts'
import { Shaft as ShaftClass } from './shaft.ts'
import { People, PersonState, isStaff } from './people.ts'
import { countStaff, countStaffIn } from './tasks.ts'
import { World, type WorldConfig } from './world.ts'

export const SAVE_VERSION = 2

type Fields = Record<string, unknown>

export interface SaveData {
  version: number
  config: WorldConfig
  world: Fields
  people: Fields
  building: Fields
  shafts: { kind: Shaft['kind']; x: number; bottom: number; top: number; fields: Fields }[]
  rng: number
}

const TRANSIENT = ['config', 'building', 'people', 'rng', 'events', 'lastBuild', 'comingTo', 'staff', 'staffIn', 'cooling']
const BUILDING_PLAIN = ['rooms', 'stairs', 'heaps', 'version']
const BUILDING_ARRAYS = ['slabStart', 'slabEnd']

const pickFields = (owner: object, keep: (key: string) => boolean): Fields =>
  Object.fromEntries(Object.entries(owner).filter(([key]) => keep(key)))

/** Every part of the state that is not held in typed arrays. */
export function plainState(world: World): Fields {
  return {
    ...pickFields(world, (key) => !TRANSIENT.includes(key)),
    rooms: world.building.rooms,
    stairs: world.building.stairs,
    heaps: world.building.heaps,
    freeSlots: world.people.freeSlots,
    peopleCount: world.people.count,
    shafts: world.building.shafts.map((shaft) => pickFields(shaft, (key) => !ArrayBuffer.isView(shaft[key as keyof Shaft]))),
  }
}

export function saveWorld(world: World): SaveData {
  const { people, building } = world
  const usedPart = (value: unknown) => {
    if (!ArrayBuffer.isView(value)) return value
    const array = value as Int32Array
    return array.slice(0, (array.length / people.capacity) * people.count)
  }
  return structuredClone({
    version: SAVE_VERSION,
    config: world.config,
    world: pickFields(world, (key) => !TRANSIENT.includes(key)),
    people: Object.fromEntries(Object.entries(people).map(([key, value]) => [key, usedPart(value)])),
    building: pickFields(building, (key) => BUILDING_PLAIN.includes(key) || BUILDING_ARRAYS.includes(key)),
    shafts: building.shafts.map((shaft) => ({
      kind: shaft.kind, x: shaft.x, bottom: shaft.bottom, top: shaft.top, fields: { ...shaft },
    })),
    rng: world.rng.state[0],
  })
}

export function loadWorld(data: SaveData): World {
  if (data.version !== SAVE_VERSION) throw new Error('unknown save version')
  const saved = structuredClone(data)
  const world = new World(saved.config)
  Object.assign(world, saved.world)
  restore(world.people, saved.people)
  restore(world.building, saved.building)
  world.building.shafts = saved.shafts.map(({ kind, x, bottom, top, fields }, id) => {
    const shaft = new ShaftClass(id, kind, x, bottom, top, world.building.levels, 1)
    restore(shaft, fields)
    return shaft
  })
  world.building.markCells()
  world.rng.state[0] = saved.rng
  countComing(world)
  countStaff(world)
  countStaffIn(world)
  return world
}

function countComing({ people, comingTo }: World): void {
  const onTheWay: number[] = [PersonState.Walking, PersonState.Waiting, PersonState.Riding, PersonState.Climbing]
  for (let person = 0; person < people.count; person++) {
    const isComing = onTheWay.includes(people.state[person]) && people.destination[person] >= 0 && !isStaff(people.role[person])
    if (isComing) comingTo[people.destination[person]]++
  }
}

function restore(owner: People | World['building'] | Shaft, fields: Fields): void {
  const target = owner as unknown as Fields
  for (const [key, value] of Object.entries(fields)) {
    if (ArrayBuffer.isView(value)) (target[key] as Int32Array).set(value as Int32Array)
    else target[key] = value
  }
}

const ARRAY_TYPES = { Uint8Array, Int8Array, Int16Array, Uint16Array, Int32Array, Uint32Array }
type ArrayName = keyof typeof ARRAY_TYPES

/** Text of a save file: typed arrays become base64, and a checksum detects damage. */
export function toSaveFile(data: SaveData, checksum: string): string {
  const content = JSON.stringify(data, (_, value: unknown) => {
    if (!ArrayBuffer.isView(value)) return value
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)
    return { array: value.constructor.name, base64: btoa(binary) }
  })
  return JSON.stringify({ game: 'tower-game', checksum, content })
}

/** Throws when the text is not a save of this game. The caller compares the checksum with the loaded state. */
export function fromSaveFile(text: string): { data: SaveData; checksum: string } {
  const file = JSON.parse(text) as { game?: string; checksum?: string; content?: string }
  if (file.game !== 'tower-game' || !file.checksum || !file.content) throw new Error('not a save file')
  const data = JSON.parse(file.content, (_, value: { array?: ArrayName; base64?: string } | null) => {
    if (!value?.array || value.base64 === undefined) return value
    const bytes = Uint8Array.from(atob(value.base64), (character) => character.charCodeAt(0))
    return new ARRAY_TYPES[value.array](bytes.buffer)
  }) as SaveData
  return { data, checksum: file.checksum }
}
