import { Rectangle, Texture } from 'pixi.js'
import { ROOMS, SHAFTS, type RoomType, type ShaftKind } from '../data/catalog.ts'
import { PROJECT_DAYS } from '../data/policies.ts'
import type { PlaceId } from '../data/places.ts'
import { COLOR_NAMES, colorsOf } from './art/palette.ts'
import {
  IDLE_FRAME, PERSON_HEIGHT_PX, PERSON_KINDS, PERSON_VARIANTS, PERSON_WIDTH_PX, drawPerson,
} from './art/people.ts'
import { Pixels } from './art/pixels.ts'
import { drawDirt, drawRoom, drawSite, type RoomLook } from './art/rooms.ts'
import { drawCar, drawShaftLevel } from './art/structure.ts'

let currentPlace: PlaceId = 'city'
let rgb = rgbOf(currentPlace)

function rgbOf(place: PlaceId): number[] {
  const colors = colorsOf(place)
  return COLOR_NAMES.map((name) => Number.parseInt(colors[name].slice(1), 16))
}

/** From now on, everything is drawn with the palette of this place. */
export function usePalette(place: PlaceId): void {
  currentPlace = place
  rgb = rgbOf(place)
}

export function toCanvas(pixels: Pixels): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = pixels.width
  canvas.height = pixels.height
  const context = canvas.getContext('2d')!
  const image = context.createImageData(pixels.width, pixels.height)
  pixels.data.forEach((value, index) => {
    if (value === 0) return
    const color = rgb[value - 1]
    image.data.set([color >> 16, (color >> 8) & 255, color & 255, 255], index * 4)
  })
  context.putImageData(image, 0, 0)
  return canvas
}

export function toTexture(pixels: Pixels): Texture {
  const texture = Texture.from(toCanvas(pixels))
  texture.source.scaleMode = 'nearest'
  return texture
}

const cache = new Map<string, Texture>()

export function cachedTexture(name: string, draw: () => Pixels): Texture {
  const key = `${currentPlace}/${name}`
  const existing = cache.get(key)
  if (existing) return existing
  const texture = toTexture(draw())
  cache.set(key, texture)
  return texture
}

export const roomTexture = (type: RoomType, look: RoomLook, variant: number) =>
  cachedTexture(`${type}/${look}/${variant}`, () => drawRoom(type, look, variant))
export const siteTexture = (type: RoomType, days: number) => cachedTexture(`site/${type}/${days}`, () => drawSite(type, days / PROJECT_DAYS))
export const dirtTexture = (type: RoomType) => cachedTexture(`dirt/${ROOMS[type].width}`, () => drawDirt(ROOMS[type].width))
export const carTexture = (kind: ShaftKind, isBroken: boolean) =>
  cachedTexture(`car/${kind}/${isBroken}`, () => drawCar(kind, isBroken))
export const shaftTexture = (kind: ShaftKind, isServed: boolean) =>
  cachedTexture(`shaft/${SHAFTS[kind].width}/${isServed}`, () => drawShaftLevel(kind, isServed))

const PATIENCE_LEVELS = 3
const FRAMES = IDLE_FRAME + 1
const DIRECTIONS = 2

/** Every person sprite in a single atlas, as the particle container needs. */
export class PersonTextures {
  private readonly textures: Texture[] = []

  constructor() {
    const columns = FRAMES * DIRECTIONS * PATIENCE_LEVELS
    const sheet = new Pixels(columns * PERSON_WIDTH_PX, PERSON_KINDS * PERSON_VARIANTS * PERSON_HEIGHT_PX)
    const places: [number, number][] = []
    for (let kind = 0; kind < PERSON_KINDS; kind++) {
      for (let variant = 0; variant < PERSON_VARIANTS; variant++) {
        for (let patience = 0; patience < PATIENCE_LEVELS; patience++) {
          for (let frame = 0; frame < FRAMES * DIRECTIONS; frame++) {
            const x = (patience * FRAMES * DIRECTIONS + frame) * PERSON_WIDTH_PX
            const y = (kind * PERSON_VARIANTS + variant) * PERSON_HEIGHT_PX
            sheet.draw(drawPerson(kind, variant, patience, frame % FRAMES), x, y, frame >= FRAMES)
            places.push([x, y])
          }
        }
      }
    }
    const { source } = toTexture(sheet)
    for (const [x, y] of places) {
      this.textures.push(new Texture({ source, frame: new Rectangle(x, y, PERSON_WIDTH_PX, PERSON_HEIGHT_PX) }))
    }
  }

  get(kind: number, variant: number, patience: number, frame: number, isFacingLeft: boolean): Texture {
    const row = (kind * PERSON_VARIANTS + variant) * PATIENCE_LEVELS + patience
    return this.textures[row * FRAMES * DIRECTIONS + frame + (isFacingLeft ? FRAMES : 0)]
  }
}
