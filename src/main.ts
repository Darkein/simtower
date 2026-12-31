import { Application } from 'pixi.js'
import { createApp, h, watch } from 'vue'
import { PLACES, type PlaceId } from './data/places.ts'
import type { Vocation } from './data/policies.ts'
import { Game } from './game.ts'
import { CELL_PX, LEVEL_PX } from './render/atlas/types.ts'
import type { PlaceSheets } from './render/atlas/loadAtlas.ts'
import { Camera } from './render/camera.ts'
import { PlaceView, darkness, outsideLight, weatherOf } from './render/placeView.ts'
import { TowerView } from './render/towerView.ts'
import { View } from './render/view.ts'
import type { WorldSize } from './sim/commands.ts'
import { PersonState } from './sim/people.ts'
import { TICKS_PER_DAY, at } from './sim/time.ts'
import { settings } from './storage/settings.ts'
import App from './ui/App.vue'
import { PointerControls } from './ui/pointer.ts'
import './ui/style.css'
import { followUpdates } from './ui/updates.ts'
import { MAX_CARS_PER_SHAFT, TICKS_PER_SECOND_AT_X1, lookState } from './worker/protocol.ts'

const IS_TEST_MODE = import.meta.env.MODE === 'test'
const TITLE_TICKS_PER_MS = 0.02
/** Number of people on screen that makes the crowd sound the loudest. */
const LOUD_CROWD = 250
const STATUS_REFRESH_MS = 300
const LONGEST_FRAME_MS = 100
const SHEET_RETRY_MS = 4000
/** In a paused game, lamps and weather take this long to settle. Then nothing moves. */
const SETTLED_AFTER_MS = 3000

const app = new Application()
await app.init({
  resizeTo: window, resolution: devicePixelRatio, autoDensity: true, background: '#0a1419', antialias: false, autoStart: false, preference: 'webgl',
})
document.body.prepend(app.canvas)

const game = new Game()
const camera = new Camera(innerWidth, innerHeight, devicePixelRatio)
const controls = new PointerControls(game, camera, app.canvas)
controls.wheelSettings = settings
const view = new View(game, camera, controls)
const scenery = new PlaceView()
app.stage.addChild(scenery.backdrop, scenery.street, scenery.weather)

createApp({ render: () => h(App, { game, view }) }).mount('#ui')

camera.setGround(PLACES.city)
camera.showGround(PLACES.city.hallX + 5)

let sheets: PlaceSheets | undefined
let tower: TowerView | undefined
let shownPlace: PlaceId = 'city'
/** Last time the picture changed for another reason than the passing time. */
let changedAt = 0

/** The sky first, then the landscape once its sheet is here. */
async function showPlace(place: PlaceId, size: WorldSize): Promise<void> {
  shownPlace = place
  scenery.showPlace(place, size)
  try {
    const sheet = await sheets?.load(place)
    if (shownPlace !== place) return
    scenery.showPlace(place, size, sheet)
    changedAt = performance.now()
  } catch (error) {
    console.warn('Landscape not loaded', error)
    setTimeout(() => shownPlace === place && void showPlace(place, size), SHEET_RETRY_MS)
  }
}

view.onSheets = (loaded) => {
  sheets = loaded
  return showPlace(shownPlace, game.building.value?.size ?? PLACES[shownPlace])
}
view.onLoaded = (atlas) => {
  tower = view.tower = new TowerView(atlas)
  tower.marks.hasOwnFarLabels = view.hasOwnFarLabels
  tower.hasMotion = !settings.reduceMotion
  app.stage.addChildAt(tower.world, 1)
  app.stage.addChild(tower.marksWorld)
  const building = game.building.value
  if (building) tower.showBuilding(building)
  void followUpdates(() => game.saveAuto())
}
void view.load()

let isCameraPlaced = false
game.readView = () => camera.place
game.onStarted = (isLoaded) => {
  isCameraPlaced = false
  tower?.reset()
  controls.clearGhost()
  game.ui.dialog = undefined
  game.setSpeed(isLoaded || settings.hasTutorial || IS_TEST_MODE || !tower ? 0 : 1)
}
watch(game.building, (building) => {
  if (!building) return
  camera.setBuilding(building)
  tower?.showBuilding(building)
  scenery.setStanding(building.spans)
  controls.refreshGhost()
  if (isCameraPlaced) return
  isCameraPlaced = true
  if (game.startView) camera.showPlace(game.startView)
  else camera.showGround(PLACES[building.place].hallX + 5)
  void showPlace(building.place, building.size)
})
// The prices change with the stars.
watch(() => game.status.value?.star, () => controls.refreshGhost())
watch(() => game.status.value?.money, (money) => money !== undefined && controls.followMoney(money))
// At sunrise, or when a cooling stops, what a ghost would have of the cold is no longer true.
watch(() => {
  const { supply, first, next } = game.status.value?.cooling ?? {}
  return `${supply} ${first} ${next?.first}`
}, () => controls.quoteAgain())
watch(() => game.ui.tool, () => controls.changeTool())
watch(settings, ({ musicVolume, effectsVolume, reduceMotion }) => {
  game.sound.setVolumes(musicVolume, effectsVolume)
  scenery.hasMotion = camera.hasMotion = !reduceMotion
  if (tower) tower.hasMotion = !reduceMotion
}, { immediate: true })
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => game.sound.start(), { once: true })

function followWindow(): void {
  app.renderer.resize(innerWidth, innerHeight, devicePixelRatio)
  camera.resize(innerWidth, innerHeight, devicePixelRatio, view.waitingGhost)
}
window.addEventListener('resize', followWindow)

const movingCars = new Set<number>()

/** A car that has just stopped on screen rings its bell. */
function ringElevators(): void {
  const { previous, current } = game.playback.shown
  const building = game.building.value
  if (!previous || !current || !building || game.ui.speed === 0) return
  for (const { id, x, carCount } of building.shafts) {
    if (x * CELL_PX < camera.x || x * CELL_PX > camera.x + camera.viewWidth) continue
    for (let car = id * MAX_CARS_PER_SHAFT; car < id * MAX_CARS_PER_SHAFT + carCount; car++) {
      const level = current.carLevel[car]
      const y = (camera.topLevel - level) * LEVEL_PX
      const isVisible = y > camera.y && y < camera.y + camera.viewHeight
      if (isVisible && level !== previous.carLevel[car]) movingCars.add(car)
      else if (isVisible && movingCars.delete(car)) game.sound.elevatorArrives()
    }
  }
}

const frames: { startedAt: number; workMs: number; visible: number }[] = []
let isRecording = false
let statusShownAt = 0
let lastFrameAt = 0
let keysReadAt = 0

let shownState: unknown[] = []

/** While a game is paused and nothing else changes, every frame would show the same picture again. */
function isAtRest(now: number): boolean {
  const state = [
    camera.version, tower, game.status.value, game.building.value, game.current, game.ticksPerSecond, game.ui.dialog, game.ui.selected, game.ui.tool, controls.ghost, settings.reduceMotion, tower?.marks.isGlowing(now),
  ]
  if (state.some((value, index) => value !== shownState[index])) changedAt = now
  shownState = state
  return game.status.value !== undefined && game.ticksPerSecond === 0 && now - changedAt > SETTLED_AFTER_MS
}

function drawFrame(startedAt: number): void {
  requestAnimationFrame(drawFrame)
  const now = performance.now()
  // A window that goes to a screen of another density does not always change size.
  if (devicePixelRatio !== app.renderer.resolution) followWindow()
  controls.moveView(Math.min(LONGEST_FRAME_MS, now - keysReadAt))
  keysReadAt = now
  camera.update(now)
  view.update(now)
  if (isAtRest(now)) return
  // The time of the picture on the screen: its drawing starts more or less late.
  const elapsed = Math.min(LONGEST_FRAME_MS, startedAt - lastFrameAt)
  lastFrameAt = startedAt
  const { playback, ticksPerSecond } = game
  playback.advance(startedAt, elapsed, ticksPerSecond)
  const { shown } = playback
  const isTitle = game.ui.dialog === 'title' && !game.status.value
  const tick = isTitle ? (at(21, 30) + now * TITLE_TICKS_PER_MS) % TICKS_PER_DAY : playback.tick
  const status = game.status.value
  const place = status?.place ?? 'city'
  const weather = weatherOf(place, tick, status?.storm === 'now')
  const night = darkness(tick)
  scenery.update({
    tick, elapsed, speed: isTitle ? 1 : ticksPerSecond / TICKS_PER_SECOND_AT_X1, camera, screenWidth: app.screen.width, screenHeight: app.screen.height, weather, season: status?.season, groundFromBottom: camera.groundFromBottom,
  })
  if (tower) {
    if (status && now - statusShownAt > STATUS_REFRESH_MS) {
      statusShownAt = now
      tower.showStatus(status, shown.current)
      ringElevators()
      game.sound.setAmbience(place, tick, night, Math.min(1, tower.visiblePeople / LOUD_CROWD), weather, ticksPerSecond === 0)
    }
    tower.update({ ...shown, tick, night, sky: outsideLight(place, tick), cloudCover: scenery.cloudCover, now, elapsed, ticksPerSecond: playback.pace, camera })
    tower.showChoice(game.ui.selected, controls.ghost, camera.zoom, night > 0.5)
    if (view.hasFloorNumbers) tower.showFloorNumbers(camera, game.ui.selected, controls.ghost, game.ui.tool !== undefined)
    else tower.hideFloorNumbers()
  }
  app.render()
  if (isRecording) frames.push({ startedAt, workMs: performance.now() - now, visible: tower?.visiblePeople ?? 0 })
}
requestAnimationFrame(drawFrame)

const parameters = new URLSearchParams(location.search)
if (IS_TEST_MODE && parameters.get('scene') === 'stress') {
  game.startStress({ blocks: Number(parameters.get('blocks') ?? 1), floors: Number(parameters.get('floors') ?? 60) })
}

if (IS_TEST_MODE) {
  Object.assign(window, {
    testApi: {
      game,
      camera,
      view,
      setTicksPerSecond: (value: number) => game.setTicksPerSecond(value),
      setSpeed: (speed: number) => game.setSpeed(speed),
      state: () => {
        let inside = 0
        for (let person = 0; person < game.peopleCount; person++) {
          const state = lookState(game.current!.look[person])
          if (state !== PersonState.Outside && state !== PersonState.Free) inside++
        }
        return { tick: game.tick, peopleCount: game.peopleCount, inside, visiblePeople: tower?.visiblePeople ?? 0 }
      },
      /** Screen position of the middle of a cell. */
      screenOf: (x: number, floor: number) => {
        const { x: left, y: top } = view.screenOf(x, floor + game.building.value!.size.basements)
        return { x: Math.round(left), y: Math.round(top) }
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
