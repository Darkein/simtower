import { Application } from 'pixi.js'
import { createApp, h, watch } from 'vue'
import { PLACES } from './data/places.ts'
import type { Vocation } from './data/policies.ts'
import { Game } from './game.ts'
import { Camera } from './render/camera.ts'
import { PlaceView, darkness, weatherOf } from './render/placeView.ts'
import { usePalette } from './render/textures.ts'
import { TowerView } from './render/towerView.ts'
import { PersonState } from './sim/people.ts'
import { TICKS_PER_DAY, at } from './sim/time.ts'
import { settings } from './storage/settings.ts'
import App from './ui/App.vue'
import { PointerControls } from './ui/pointer.ts'
import './ui/style.css'
import { lookState } from './worker/protocol.ts'

const IS_TEST_MODE = import.meta.env.MODE === 'test'
const TITLE_TICKS_PER_MS = 0.02
/** Number of people on screen that makes the crowd sound the loudest. */
const LOUD_CROWD = 250
const SPRITE_REFRESH_MS = 300

const app = new Application()
await app.init({ resizeTo: window, background: '#1b1726', antialias: false, autoStart: false, preference: 'webgl' })
document.body.prepend(app.canvas)

const game = new Game()
const camera = new Camera(app.canvas)
const scenery = new PlaceView()
const tower = new TowerView()
const controls = new PointerControls(game, camera, app.canvas)
app.stage.addChild(scenery.backdrop, tower.world, scenery.weather)
tower.world.addChildAt(scenery.ground, 0)

createApp({ render: () => h(App, { game, onCenterOn: (x: number, level: number) => camera.centerOn(x, level) }) }).mount('#ui')

camera.showGround(PLACES.city)
scenery.showPlace('city', PLACES.city)

let isCameraPlaced = false
game.onStarted = () => {
  isCameraPlaced = false
  game.ui.dialog = undefined
  game.setSpeed(settings.hasTutorial || IS_TEST_MODE ? 0 : 1)
}
watch(game.building, (view) => {
  if (!view) return
  usePalette(view.place)
  tower.showBuilding(view)
  if (isCameraPlaced) return
  isCameraPlaced = true
  camera.showGround(view.size)
  scenery.showPlace(view.place, view.size)
})
watch(settings, ({ musicVolume, effectsVolume, reduceMotion }) => {
  game.sound.setVolumes(musicVolume, effectsVolume)
  scenery.hasMotion = !reduceMotion
  tower.hasMotion = !reduceMotion
}, { immediate: true })
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => game.sound.start(), { once: true })

const movingCars = new Set<number>()

/** A car that has just stopped on screen rings its bell. */
function ringElevators(): void {
  const { previous, current } = game
  const view = game.building.value
  if (!previous || !current || !view || game.ui.speed === 0) return
  for (const { id, x, carCount } of view.shafts) {
    if (x * 16 < camera.x || x * 16 > camera.x + camera.viewWidth) continue
    for (let car = id * 8; car < id * 8 + carCount; car++) {
      const level = current.carLevel[car]
      const y = (view.size.floors + view.size.basements - 1 - level) * 32
      const isVisible = y > camera.y && y < camera.y + camera.viewHeight
      if (isVisible && level !== previous.carLevel[car]) movingCars.add(car)
      else if (isVisible && movingCars.delete(car)) game.sound.elevatorArrives()
    }
  }
}

const frames: { startedAt: number; workMs: number; visible: number }[] = []
let isRecording = false
let spritesDrawnAt = 0

function drawFrame(startedAt: number): void {
  requestAnimationFrame(drawFrame)
  const workStart = performance.now()
  const { previous, current, ticksPerSecond } = game
  const isTitle = game.ui.dialog === 'title'
  const progress = ticksPerSecond === 0 ? 1 : Math.min(1, ((workStart - game.tickReceivedAt) / 1000) * ticksPerSecond)
  const tick = isTitle && !game.status.value ? (at(17) + workStart * TITLE_TICKS_PER_MS) % TICKS_PER_DAY : game.tick
  controls.moveWithKeys()
  camera.applyTo(tower.world)
  const status = game.status.value
  const place = status?.place ?? 'city'
  const weather = weatherOf(place, tick, status?.storm === 'now')
  scenery.update(tick, workStart, camera, app.screen.width, app.screen.height, weather)
  if (current) tower.update(previous ?? current, current, game.peopleCount, progress, camera, tick)
  if (status && workStart - spritesDrawnAt > SPRITE_REFRESH_MS) {
    spritesDrawnAt = workStart
    tower.showStatus(status, workStart)
    ringElevators()
    game.sound.setAmbience(place, darkness(tick), Math.min(1, tower.visiblePeople / LOUD_CROWD), weather, ticksPerSecond === 0)
  }
  tower.showMarks(game.ui.selected, controls.ghost)
  app.render()
  if (isRecording) frames.push({ startedAt, workMs: performance.now() - workStart, visible: tower.visiblePeople })
}
requestAnimationFrame(drawFrame)

if (IS_TEST_MODE) {
  const parameters = new URLSearchParams(location.search)
  if (parameters.get('scene') === 'stress') {
    game.startStress({ blocks: Number(parameters.get('blocks') ?? 1), floors: Number(parameters.get('floors') ?? 60) })
  }
  Object.assign(window, {
    testApi: {
      game,
      camera,
      setTicksPerSecond: (value: number) => game.setTicksPerSecond(value),
      setSpeed: (speed: number) => game.setSpeed(speed),
      state: () => {
        let inside = 0
        for (let person = 0; person < game.peopleCount; person++) {
          const state = lookState(game.current!.look[person])
          if (state !== PersonState.Outside && state !== PersonState.Free) inside++
        }
        return { tick: game.tick, peopleCount: game.peopleCount, inside, visiblePeople: tower.visiblePeople }
      },
      /** Screen position of the middle of a cell. */
      screenOf: (x: number, floor: number) => {
        const { size } = game.building.value!
        return {
          x: Math.round((x * 16 + 8 - camera.x) * camera.zoom),
          y: Math.round(((size.floors - 1 - floor) * 32 + 16 - camera.y) * camera.zoom),
        }
      },
      measureDay: () => game.measureDay(),
      playBot: (vocation: Vocation, untilStar: number) => game.playBot(vocation, untilStar),
      startRecording() {
        frames.length = 0
        isRecording = true
      },
      stopRecording() {
        isRecording = false
        return frames
      },
    },
  })
}
