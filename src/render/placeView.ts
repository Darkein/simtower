import { Container, Sprite, Texture, type TextureSource } from 'pixi.js'
import { PLACES, type PlaceId } from '../data/places.ts'
import type { WorldSize } from '../sim/commands.ts'
import type { Season } from '../sim/weather.ts'
import type { Frame } from './atlas/types.ts'
import { OutsideClock } from './places/clock.ts'
import { InkColors, type Weather } from './places/light.ts'
import { InkTexture, QuadMesh, type Sheet } from './places/quadMesh.ts'
import type { Moment, Standing } from './places/scenery.ts'
import { SCENES } from './places/scenes.ts'
import { Viewpoint, type CameraPosition } from './places/viewpoint.ts'
import { MOST_DROPS, drawWeather, roofHeights } from './places/weather.ts'

export { darkness, outsideLight, weatherOf, type Weather } from './places/light.ts'

const GROUND_FROM_BOTTOM_PX = 230
const WEATHER_FADE_MS = 2500
const GLINT_TURN_MS = 3800
const BACKDROP_QUADS = 2600
const STREET_QUADS = 1200
/** Ink that stands for the whole sky while the sheet of the place is loading. */
const WAITING_INK = 24

export interface PlaceFrame {
  /** Minutes of the simulation, with decimals. */
  tick: number
  /** Milliseconds since the last frame. */
  elapsed: number
  /** 1 at the normal speed of the game, 0 in pause. */
  speed: number
  camera: CameraPosition
  screenWidth: number
  screenHeight: number
  weather: Weather
  season?: Season
  /** Screen pixels between the ground line and the bottom of the screen in the normal view of the ground. */
  groundFromBottom?: number
}

/** Everything outside the tower. See places/README.md. */
export class PlaceView {
  readonly backdrop = new Container()
  readonly street = new Container()
  readonly weather = new Container()
  hasMotion = true
  private readonly waitingSky = new Sprite(Texture.WHITE)
  private place: PlaceId = 'city'
  private size: WorldSize = PLACES.city
  private standing: Standing = []
  private roofs: Float32Array = new Float32Array(0)
  private readonly colors = new InkColors('city')
  private readonly inks = new InkTexture(this.colors.bytes)
  private planes: { behind: QuadMesh; front: QuadMesh; falling: QuadMesh } | undefined
  private hasSheet = false
  private weatherKind: Exclude<Weather, undefined> = 'rain'
  private weatherAmount = 0
  private readonly clock = new OutsideClock()

  constructor() {
    this.backdrop.addChild(this.waitingSky)
  }

  /** Without a sheet, the sky stays plain until the next call. */
  showPlace(place: PlaceId, size: WorldSize, sheet?: { source: TextureSource; frame: Frame }): void {
    this.size = size
    if (place !== this.place) {
      this.colors.usePlace(place)
      this.place = place
      this.weatherAmount = 0
      this.hasSheet = false
    }
    this.setStanding(this.standing)
    if (!sheet) return
    this.hasSheet = true
    this.useSheet({ place, source: sheet.source, x: sheet.frame.x - sheet.frame.offsetX, y: sheet.frame.y - sheet.frame.offsetY })
  }

  private useSheet(sheet: Sheet): void {
    if (this.planes) {
      for (const plane of Object.values(this.planes)) plane.useSheet(sheet)
      return
    }
    this.planes = {
      behind: new QuadMesh(BACKDROP_QUADS, sheet, this.inks),
      front: new QuadMesh(STREET_QUADS, sheet, this.inks),
      falling: new QuadMesh(MOST_DROPS, sheet, this.inks),
    }
    this.backdrop.addChild(this.planes.behind.mesh)
    this.street.addChild(this.planes.front.mesh)
    this.weather.addChild(this.planes.falling.mesh)
  }

  /** How much of the sun the bad weather hides, from 0 to 1. */
  get cloudCover(): number {
    return this.weatherAmount
  }

  /** What is built: the spans of each level, the deepest basement first. */
  setStanding(standing: Standing): void {
    this.standing = standing
    this.roofs = roofHeights(standing, this.size.basements, this.size.width)
  }

  update({ tick, elapsed, speed, camera, screenWidth, screenHeight, weather, season, groundFromBottom = GROUND_FROM_BOTTOM_PX }: PlaceFrame): void {
    this.changeWeather(weather, elapsed)
    this.clock.advance(elapsed, speed)
    const { motion, calmMotion } = this.hasMotion ? this.clock : { motion: 0, calmMotion: 0 }
    this.colors.update({
      tick, season, glintTurns: calmMotion / GLINT_TURN_MS,
      weather: this.weatherAmount > 0 ? { kind: this.weatherKind, amount: this.weatherAmount } : undefined,
    })
    const { planes } = this
    const isReady = planes !== undefined && this.hasSheet
    this.waitingSky.visible = !isReady
    for (const container of [this.street, this.weather]) container.visible = isReady
    if (!isReady) {
      const [red, green, blue] = this.colors.bytes.subarray(WAITING_INK * 4)
      this.waitingSky.tint = (red << 16) | (green << 8) | blue
      this.waitingSky.setSize(screenWidth, screenHeight)
      if (planes) planes.behind.mesh.visible = false
      return
    }
    this.inks.source.update()

    const density = globalThis.devicePixelRatio || 1
    const view = new Viewpoint(camera, this.size, screenWidth, screenHeight, groundFromBottom, density)
    const moment: Moment = { view, tick, motion, calmMotion, season, standing: this.standing, groundLevel: this.size.basements }
    const { behind, front, falling } = planes
    const scene = SCENES[this.place]
    for (const plane of [behind, front, falling]) plane.start(screenWidth, screenHeight, density)
    scene.drawBackdrop(behind, moment)
    scene.drawStreet(front, moment)
    if (this.weatherAmount > 0 && this.hasMotion) drawWeather(falling, view, this.weatherKind, this.weatherAmount, calmMotion, this.roofs)
    for (const plane of [behind, front, falling]) plane.finish()
  }

  /** Clouds and rain come and go little by little. One weather leaves before the next one comes. */
  private changeWeather(weather: Weather, elapsed: number): void {
    const step = elapsed / WEATHER_FADE_MS
    if (weather && this.weatherAmount === 0) this.weatherKind = weather
    const goal = weather === this.weatherKind ? 1 : 0
    this.weatherAmount = Math.max(0, Math.min(1, this.weatherAmount + (goal === 1 ? step : -step)))
  }
}
