import { Container, Graphics, Sprite, TilingSprite } from 'pixi.js'
import type { PlaceId } from '../data/places.ts'
import type { WorldSize } from '../sim/commands.ts'
import { TICKS_PER_DAY, at, dayOf, timeOfDay } from '../sim/time.ts'
import { LAYER_WIDTH, SCENERY, drawCloud, drawEarth, drawGull, drawMist, drawStreet, drawStreetLamp, type Layer } from './art/scenery.ts'
import type { Color } from './art/palette.ts'
import { Pixels } from './art/pixels.ts'
import { CELL_PX, LEVEL_PX } from './art/rooms.ts'
import type { Camera } from './camera.ts'
import { cachedTexture } from './textures.ts'

const SKY_STARTS = [at(0), at(5), at(7, 30), at(18, 30), at(21)]
const SKY_FADE_TICKS = 45
const SKY_HEIGHT = 384
/** Share of each color band used to blend into the next one. */
const SKY_BLEND = 0.35
const STREET_REACH_PX = 1600
const LAYER_DEPTHS = [0.12, 0.25, 0.45]
const LAMP_SPACING_PX = 220
const DROPS = 260
const RAIN_CYCLE_DAYS = 4
const SNOW_CYCLE_DAYS = 3
const GULLS = 7
const VEHICLE_COUNT = 9
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

function drawSky(colors: Color[]): Pixels {
  const pixels = new Pixels(4, SKY_HEIGHT)
  for (let y = 0; y < SKY_HEIGHT; y++) {
    const position = (y / SKY_HEIGHT) * (colors.length - 1)
    const index = Math.floor(position)
    for (let x = 0; x < 4; x++) {
      const blend = (position - index - (1 - SKY_BLEND)) / SKY_BLEND
      const isNext = blend > (BAYER[(y % 4) * 4 + x] + 0.5) / 16
      pixels.dot(x, y, colors[isNext ? index + 1 : index])
    }
  }
  return pixels
}

/** 0 in full day, 1 in full night. */
export function darkness(tick: number): number {
  const time = timeOfDay(tick)
  if (time < at(5) || time >= at(21, 30)) return 1
  if (time < at(7, 30)) return 1 - (time - at(5)) / at(2, 30)
  if (time < at(18, 30)) return 0
  return (time - at(18, 30)) / at(3)
}

export type Weather = 'rain' | 'snow' | 'storm' | undefined

export function weatherOf(place: PlaceId, tick: number, isStormy: boolean): Weather {
  if (isStormy) return 'storm'
  if (place === 'city' && dayOf(tick) % RAIN_CYCLE_DAYS === 1 && timeOfDay(tick) > at(9)) return 'rain'
  if (place === 'mountain' && dayOf(tick) % SNOW_CYCLE_DAYS === 1) return 'snow'
  return undefined
}

/** How the drops of each weather fall, in pixels per millisecond. */
const FALLS = {
  rain: { width: 1, height: 7, count: 160, down: 0.7, side: 0, alpha: 0.55 },
  snow: { width: 2, height: 2, count: 160, down: 0.06, side: 0.02, alpha: 0.9 },
  storm: { width: 3, height: 2, count: DROPS, down: 0.3, side: 0.6, alpha: 0.9 },
}

/** Sky, landscape and weather behind the tower, plus the street at its foot. */
export class PlaceView {
  /** Fixed to the screen, behind everything. */
  readonly backdrop = new Container()
  /** Fixed to the screen, in front of the tower. */
  readonly weather = new Container()
  /** Part of the world, behind the tower. */
  readonly ground = new Container()
  hasMotion = true
  private place: PlaceId = 'city'
  private skies: TilingSprite[] = []
  private readonly stars = new Graphics()
  private readonly sun = new Graphics()
  private clouds: Sprite[] = []
  private layers: { day: TilingSprite; lights: TilingSprite; depth: number; drift: number }[] = []
  private mists: TilingSprite[] = []
  private gulls: Sprite[] = []
  private lamps: Sprite[] = []
  private movers: { sprite: Sprite; speed: number; offset: number }[] = []
  private readonly drops: Sprite[] = []
  private readonly veil = new Graphics().rect(0, 0, 1, 1).fill('#e6eef6')
  private groundY = 0
  private groundWidth = 1

  constructor() {
    for (let star = 0; star < 90; star++) {
      this.stars.rect((star * 397) % 2600, (star * 211) % 700, star % 7 === 0 ? 3 : 2, star % 7 === 0 ? 3 : 2).fill('#fffaf0')
    }
    this.sun.rect(-18, -26, 36, 52).rect(-26, -18, 52, 36).fill('#fffaf0')
    this.weather.addChild(this.veil)
    for (let index = 0; index < DROPS; index++) {
      const drop = new Sprite()
      drop.scale.set(2)
      this.drops.push(drop)
      this.weather.addChild(drop)
    }
  }

  /** Call it after `usePalette`. */
  showPlace(place: PlaceId, size: WorldSize): void {
    this.place = place
    this.showBackdrop()
    this.showGround(size)
  }

  private showBackdrop(): void {
    const { skies, drawLayer, drift, hasGulls, hasMist } = SCENERY[this.place]
    for (const child of this.backdrop.removeChildren()) if (child !== this.stars && child !== this.sun) child.destroy()
    this.skies = skies.map((colors, index) => tiling(`sky/${index}`, () => drawSky(colors), 4, SKY_HEIGHT))
    this.backdrop.addChild(...this.skies, this.stars, this.sun)
    this.clouds = Array.from({ length: 6 }, (_, cloud) => new Sprite(cachedTexture(`cloud/${cloud % 2}`, () => drawCloud(cloud % 2))))
    for (const cloud of this.clouds) cloud.scale.set(3)
    this.backdrop.addChild(...this.clouds)
    this.mists = []
    this.layers = LAYER_DEPTHS.map((depth, index) => {
      const layer = index as Layer
      const { height } = drawLayer(layer, false)
      const day = tiling(`layer/${layer}`, () => drawLayer(layer, false), LAYER_WIDTH, height)
      const lights = tiling(`layer/${layer}/lit`, () => drawLayer(layer, true), LAYER_WIDTH, height)
      this.backdrop.addChild(day, lights)
      if (hasMist) {
        const mist = tiling('mist', drawMist, 320, 48)
        this.mists.push(mist)
        this.backdrop.addChild(mist)
      }
      return { depth, day, lights, drift: drift[layer] / 1000 }
    })
    this.gulls = Array.from({ length: hasGulls ? GULLS : 0 }, () => new Sprite(cachedTexture('gull/false', () => drawGull(false))))
    for (const gull of this.gulls) gull.scale.set(2)
    if (this.gulls.length > 0) this.backdrop.addChild(...this.gulls)
  }

  private showGround({ width, floors, basements }: WorldSize): void {
    const { drawTree, movers } = SCENERY[this.place]
    this.groundY = floors * LEVEL_PX
    this.ground.removeChildren().forEach((child) => child.destroy())
    this.lamps = []
    this.movers = []
    const left = -STREET_REACH_PX
    const total = width * CELL_PX + STREET_REACH_PX * 2
    this.groundWidth = total
    const earth = tiling('earth', drawEarth, total, basements * LEVEL_PX + 1200)
    earth.position.set(left, this.groundY)
    const street = tiling('street', drawStreet, total, 22)
    street.position.set(left, this.groundY)
    this.ground.addChild(earth, street)
    for (let x = left; x < left + total; x += LAMP_SPACING_PX) {
      const lamp = new Sprite(cachedTexture('lamp/false', () => drawStreetLamp(false)))
      lamp.position.set(x, this.groundY - 44)
      this.lamps.push(lamp)
      this.ground.addChild(lamp)
      if (!drawTree) continue
      const tree = new Sprite(cachedTexture('tree', drawTree))
      tree.position.set(x + LAMP_SPACING_PX / 2, this.groundY + 2 - tree.height)
      this.ground.addChild(tree)
    }
    for (let index = 0; index < VEHICLE_COUNT; index++) {
      const model = index % movers.length
      const isLeftward = index % 2 === 1
      const sprite = new Sprite(cachedTexture(`mover/${model}`, movers[model]))
      sprite.scale.x = isLeftward ? -1 : 1
      sprite.y = this.groundY + (isLeftward ? 9 : 17) - sprite.height
      this.movers.push({ sprite, speed: (isLeftward ? -1 : 1) * (0.05 + (index % 4) * 0.012), offset: (index * 613) % total })
      this.ground.addChild(sprite)
    }
  }

  update(tick: number, now: number, camera: Camera, screenWidth: number, screenHeight: number, weather: Weather): void {
    const night = darkness(tick)
    const time = timeOfDay(tick)
    const skyScale = Math.ceil(screenHeight / SKY_HEIGHT)
    this.skies.forEach((sky, index) => {
      sky.width = screenWidth
      sky.height = screenHeight
      sky.tileScale.set(skyScale)
      const elapsed = time - SKY_STARTS[index]
      sky.alpha = index === 0 ? 1 : elapsed < 0 ? 0 : Math.min(1, elapsed / SKY_FADE_TICKS)
    })
    const altitude = this.groundY - camera.y - camera.viewHeight / 2
    this.stars.alpha = night
    this.stars.y = altitude * 0.05
    const isMoon = night > 0.5
    const course = isMoon ? ((time + at(4)) % TICKS_PER_DAY) / at(10) : (time - at(6)) / at(14)
    this.sun.tint = isMoon ? '#cfd0d6' : '#f8e07a'
    this.sun.position.set(screenWidth * course, screenHeight * (0.5 - course * (1 - course) * 1.4) + altitude * 0.08)

    const motion = this.hasMotion ? now : 0
    this.clouds.forEach((cloud, index) => {
      const span = screenWidth + 400
      cloud.x = ((motion * 0.006 * (1 + (index % 3) * 0.4) + index * 470 - camera.x * 0.05) % span + span) % span - 220
      cloud.y = 40 + ((index * 97) % 260) + altitude * 0.1
      cloud.alpha = weather ? 0.75 : 0.85 - night * 0.6
      cloud.tint = weather || night > 0.5 ? '#9c9db3' : '#ffffff'
    })

    const horizon = (this.groundY - camera.y) * camera.zoom
    const shade = nightTint(night)
    this.layers.forEach(({ day, lights, depth, drift }, index) => {
      for (const layer of [day, lights]) {
        layer.width = screenWidth
        layer.tileScale.set(camera.zoom)
        layer.height = layer.texture.height * camera.zoom
        layer.tilePosition.x = Math.round((motion * drift - camera.x * depth) * camera.zoom)
        layer.y = Math.round(horizon + Math.max(0, -altitude * (1 - depth) * 0.3) - layer.height)
      }
      day.tint = shade
      lights.alpha = night
      const mist = this.mists[index]
      if (!mist) return
      mist.width = screenWidth
      mist.tileScale.set(camera.zoom)
      mist.height = 48 * camera.zoom
      mist.tilePosition.x = Math.round((motion * 0.004 * (index + 1) - camera.x * depth) * camera.zoom)
      mist.y = Math.round(day.y + day.height * 0.55)
      mist.tint = shade
      mist.alpha = weather ? 0.6 : mistiness(time)
    })
    const flight = screenWidth + 200
    this.gulls.forEach((gull, index) => {
      const isFlapping = Math.floor(motion / 180 + index * 1.7) % 6 < 2
      gull.texture = cachedTexture(`gull/${isFlapping}`, () => drawGull(isFlapping))
      gull.x = (motion * (0.03 + index * 0.004) + index * 331) % flight - 100
      gull.y = horizon - (170 + index * 47) * camera.zoom + Math.sin(motion / 900 + index) * 12
      gull.visible = night < 0.6
      gull.tint = shade
    })
    for (const child of this.ground.children) child.tint = shade

    const isLit = night > 0.4
    for (const lamp of this.lamps) {
      lamp.texture = cachedTexture(`lamp/${isLit}`, () => drawStreetLamp(isLit))
      lamp.tint = isLit ? '#ffffff' : shade
    }
    const span = this.groundWidth
    for (const { sprite, speed, offset } of this.movers) {
      sprite.x = (((motion * speed + offset) % span) + span) % span - STREET_REACH_PX
    }

    this.weather.visible = weather !== undefined && this.hasMotion
    if (!weather || !this.hasMotion) return
    const { width, height, count, down, side, alpha } = FALLS[weather]
    const texture = cachedTexture(`drop/${weather}`, () => new Pixels(width, height).rect(0, 0, width, height, 'weather'))
    this.veil.visible = weather === 'storm'
    this.veil.scale.set(screenWidth, screenHeight)
    this.veil.alpha = 0.22 * (1 - night * 0.6)
    this.drops.forEach((drop, index) => {
      drop.visible = index < count
      drop.texture = texture
      drop.alpha = alpha
      drop.x = (now * side * (1 + (index % 4) * 0.12) + index * 197) % (screenWidth + 20) - 10
      drop.y = (now * down * (1 + (index % 5) * 0.12) + index * 331) % (screenHeight + 20) - 20
    })
  }
}

/** Mountain mist: thick at dawn, thin in the afternoon. */
function mistiness(time: number): number {
  if (time < at(9)) return 0.75
  if (time < at(12)) return 0.75 - ((time - at(9)) / at(3)) * 0.6
  if (time < at(18)) return 0.15
  return 0.15 + ((time - at(18)) / at(6)) * 0.6
}

function tiling(key: string, draw: () => Pixels, width: number, height: number): TilingSprite {
  return new TilingSprite({ texture: cachedTexture(key, draw), width, height })
}

/** Color of what the night darkens, from 0 (day) to 1 (night). */
export function nightTint(night: number): number {
  const channel = (dark: number) => Math.round(255 + (dark - 255) * night)
  return (channel(0x50) << 16) | (channel(0x55) << 8) | channel(0x88)
}
