import { ImageSource, Rectangle, Texture, type TextureSource } from 'pixi.js'
import type { RoomType } from '../../data/catalog.ts'
import { PLACE_IDS, type PlaceId } from '../../data/places.ts'
import { LIGHT_STATES, type Atlas, type Frame, type LightState, type PersonArt, type RoomArt } from './types.ts'

const MIRRORED = 12
/** The sheets of the places are heavy, and they are not pictures: each one is loaded when its place is shown. */
const SHEETS = PLACE_IDS.map((place) => `place.${place}`)

/** A picture ready to be drawn. The offset puts it back in its original box. */
export interface Picture {
  texture: Texture
  mirrored: Texture
  offsetX: number
  offsetY: number
  width: number
  height: number
}

export interface RoomPictures {
  art: RoomArt
  back: Record<LightState, Picture>
  front: Record<LightState, Picture> | undefined
  show: { back: Picture; front: Picture | undefined } | undefined
}

export interface Gesture {
  pictures: Picture[]
  /** Time at which each picture ends, in milliseconds. */
  ends: number[]
  length: number
  anchorX: number
  anchorY: number
}

export interface Body {
  art: PersonArt
  gestures: Map<string, Gesture>
}

type Sources = Map<string, TextureSource>

/** Everything outside the tower, for `PlaceView.showPlace`. */
export class PlaceSheets {
  private readonly data: Atlas
  private readonly pages = new Map<string, Promise<TextureSource>>()

  constructor(data: Atlas) {
    this.data = data
  }

  /** After a failure, the next call tries again. */
  async load(place: PlaceId): Promise<{ source: TextureSource; frame: Frame } | undefined> {
    const frame = this.data.parts[`place.${place}`]
    if (!frame) return undefined
    const page = this.pages.get(frame.page) ?? loadPage(this.data.pages[frame.page], { format: 'r8unorm' })
    this.pages.set(frame.page, page)
    try {
      return { source: await page, frame }
    } catch (error) {
      this.pages.delete(frame.page)
      throw error
    }
  }
}

/** The atlas once its pages are on the graphics card. */
export class TowerAtlas {
  readonly bodies: Body[]
  readonly data: Atlas
  private readonly sources: Sources
  private readonly rooms = new Map<RoomType, RoomPictures[]>()
  private readonly parts = new Map<string, Picture>()

  constructor(data: Atlas, sources: Sources) {
    this.data = data
    this.sources = sources
    for (const art of data.rooms) {
      const pictures = { art, back: this.allStates(art.back), front: art.front && this.allStates(art.front), show: art.show && { back: this.picture(art.show.back), front: art.show.front && this.picture(art.show.front) } }
      this.rooms.set(art.type, [...(this.rooms.get(art.type) ?? []), pictures])
    }
    for (const [name, frame] of Object.entries(data.parts)) {
      if (!SHEETS.includes(name)) this.parts.set(name, this.picture(frame))
    }
    this.bodies = data.people.map((art) => ({ art, gestures: this.gesturesOf(art) }))
  }

  /** Every way to furnish a room of this type. */
  roomsOf(type: RoomType): RoomPictures[] {
    return this.rooms.get(type) ?? []
  }

  part(name: string): Picture | undefined {
    return this.parts.get(name)
  }

  /** Averages the pixels instead of leaving some out: clean at half the size only, where no seam shows between two pictures. */
  smooth(isSmooth: boolean): void {
    const scaleMode = isSmooth ? 'linear' : 'nearest'
    for (const { style } of this.sources.values()) {
      if (style.scaleMode === scaleMode) continue
      style.scaleMode = scaleMode
      style.update()
    }
  }

  private allStates(frames: Record<LightState, Frame>): Record<LightState, Picture> {
    return Object.fromEntries(LIGHT_STATES.map((state) => [state, this.picture(frames[state])])) as Record<LightState, Picture>
  }

  private picture({ page, x, y, w, h, offsetX, offsetY }: Frame): Picture {
    const source = this.sources.get(page)!
    const frame = new Rectangle(x, y, w, h)
    return { texture: new Texture({ source, frame }), mirrored: new Texture({ source, frame, rotate: MIRRORED }), offsetX, offsetY, width: w, height: h }
  }

  private gesturesOf({ activities }: PersonArt): Map<string, Gesture> {
    return new Map(Object.entries(activities).map(([name, { frames, durations, anchorX, anchorY }]) => {
      let length = 0
      const ends = frames.map((_, index) => (length += durations[index] ?? 200))
      return [name, { pictures: frames.map((frame) => this.picture(frame)), ends, length, anchorX, anchorY }]
    }))
  }
}

export async function loadIndex(): Promise<Atlas> {
  const response = await fetch(new URL('./atlas.json', import.meta.url))
  if (!response.ok) throw new Error(`atlas.json: ${response.status}`)
  return response.json()
}

/** Every page but the sheets of the places. `onProgress` goes from 0 to 1. */
export async function loadTowerAtlas(data: Atlas, onProgress: (progress: number) => void): Promise<TowerAtlas> {
  const usedPages = new Set<string>()
  for (const { back, front } of data.rooms) for (const state of LIGHT_STATES) usedPages.add(back[state].page).add(front?.[state].page ?? back[state].page)
  for (const { show } of data.rooms) for (const frame of [show?.back, show?.front]) if (frame) usedPages.add(frame.page)
  for (const { activities } of data.people) for (const { frames } of Object.values(activities)) for (const { page } of frames) usedPages.add(page)
  for (const [name, { page }] of Object.entries(data.parts)) if (!SHEETS.includes(name)) usedPages.add(page)

  const pages = [...usedPages]
  const progress = new Float64Array(pages.length)
  const loaded = await Promise.all(pages.map((page, index) => loadPage(data.pages[page], {
    onProgress(share) {
      progress[index] = share
      onProgress(progress.reduce((sum, value) => sum + value, 0) / pages.length)
    },
  })))
  return new TowerAtlas(data, new Map(pages.map((page, index) => [page, loaded[index]])))
}

/** The sheet of a place holds ink numbers, all in its red channel: one channel is enough on the graphics card. */
async function loadPage(file: string, { format = 'rgba8unorm', onProgress }: { format?: 'rgba8unorm' | 'r8unorm'; onProgress?: (share: number) => void }): Promise<TextureSource> {
  const response = await fetch(`${import.meta.env.BASE_URL}art/${file}`)
  if (!response.ok || !response.body) throw new Error(`${file}: ${response.status}`)
  const size = Number(response.headers.get('content-length')) || Infinity
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let received = 0
  for (const reader = response.body.getReader(); ; ) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    onProgress?.(Math.min(0.95, received / size))
  }
  const resource = await createImageBitmap(new Blob(chunks, { type: `image/${file.split('.').at(-1)}` }), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' })
  onProgress?.(1)
  return new ImageSource({ resource, format, alphaMode: 'premultiplied-alpha', scaleMode: 'nearest' })
}
