import { reactive, shallowRef } from 'vue'
import { UNPAID_TEXT, foundText, peaceText, refusalText, resignedText, stormText } from './data/texts.ts'
import type { Advice } from './sim/advisor.ts'
import type { RoomType, ShaftKind } from './data/catalog.ts'
import type { PlaceId } from './data/places.ts'
import type { Vocation } from './data/policies.ts'
import type { Trade } from './data/staff.ts'
import type { StressOptions } from './data/scenes.ts'
import type { BuildCommand, Command, CommandError, Quote, ResizeCommand, Target } from './sim/commands.ts'
import { fromSaveFile, toSaveFile } from './sim/save.ts'
import { TICKS_PER_DAY } from './sim/time.ts'
import type { Request } from './sim/requestTypes.ts'
import type { GameEvent } from './sim/world.ts'
import { Sound } from './audio/sound.ts'
import { Playback } from './render/playback.ts'
import { celebrate, forgetCelebrations, openMoment, settleGains } from './ui/guide/celebrations.ts'
import { ROOM_OF_STEP } from './ui/guide/spots.ts'
import { roomOnTwoFloors } from './ui/links.ts'
import { settings } from './storage/settings.ts'
import { readSave, setAutoSaveAside, writeSave, type SaveSlot, type SavedGame, type SavedView } from './storage/saves.ts'
import { storageName } from './storage/storageName.ts'
import {
  Snapshot, TICKS_PER_SECOND_AT_X1, type BuildingView, type DayMeasure, type FromWorker, type GameStatus, type Overlay, type StoreResult, type ToWorker,
} from './worker/protocol.ts'

export type Tool = { kind: 'room'; room: RoomType } | { kind: 'shaft'; shaft: ShaftKind } | { kind: 'stairs' } | { kind: 'demolish' }
export type Dialog = 'title' | 'menu' | 'report' | 'policy' | 'finished'
/** What stands beside the tower without stopping the game. One at a time. */
export type Panel = 'build' | 'requests' | 'reviews' | 'staff' | 'views' | 'goals'
export interface Notice {
  id: number
  text: string
  isError: boolean
}

const TOAST_MS = 4000
/** Actions that follow each other closely are saved together. */
const SAVE_DELAY_MS = 1000
const SAVE_INTERVAL_MS = 30_000
const LAST_SAVE_MS = 150

/** The worker dies with the page: this leaves it the time to write the last save. */
function holdPage(): void {
  const end = performance.now() + LAST_SAVE_MS
  while (performance.now() < end);
}

/** When a tab has started to play. The number decides between two that start together. */
interface Turn {
  at: number
  number: number
}
const isLater = (one: Turn, two: Turn) => one.at > two.at || (one.at === two.at && one.number > two.number)

/** Links the simulation worker, the display and the panels. */
export class Game {
  readonly status = shallowRef<GameStatus>()
  readonly building = shallowRef<BuildingView>()
  readonly ui = reactive({
    speed: 0,
    tool: undefined as Tool | undefined,
    selected: undefined as Target | undefined,
    overlay: 'none' as Overlay,
    dialog: 'title' as Dialog | undefined,
    panel: undefined as Panel | undefined,
    /** The trade that the staff panel shows first when it opens. */
    staffTrade: undefined as Trade | undefined,
    /** `target` is what a click would demolish; `isConfirming` once it has been clicked a first time. */
    hint: undefined as { text: string; isError: boolean; x: number; y: number; target?: Target; isConfirming?: boolean; isOutOfReach?: boolean } | undefined,
    /** How the room about to be built would be linked to another. */
    link: undefined as Quote['link'],
    /** What the simulation says of the thing about to be built. */
    quoted: undefined as Quote | undefined,
    toasts: [] as Notice[],
    /** Arrived and not unfolded yet, by their id. */
    newRequests: [] as number[],
    /** Those that a notice still has to announce. */
    announcedRequests: [] as number[],
    /** The one that the list of the requests has to unfold, until it has. */
    askedRequest: undefined as number | undefined,
    advice: undefined as (Advice & { shaft: number }) | undefined,
    isAdvising: false,
    /** A game that has just been opened, or was out of sight, waits for the player. */
    isBack: false,
    /** A room that already linked two floors when the game was opened: they are told once to those who knew the game without them. */
    linkedRoom: undefined as number | undefined,
    /** Another tab plays: this one no longer saves. */
    isElsewhere: false,
    /** The last game could not be opened. */
    isSaveDamaged: false,
  })
  readonly sound = new Sound()
  readonly playback = new Playback()
  /** The last one received: `playback` tells what is on screen. */
  current: Snapshot | undefined
  tick = 0
  peopleCount = 0
  ticksPerSecond = 0
  onStarted: ((isLoaded: boolean) => void) | undefined
  /** Set by main.ts: where the player looks. */
  readView: () => SavedView = () => ({ x: 0, level: 0, zoom: 1, isWholeTower: false })
  /** Where the player was looking in the game that starts. */
  startView: SavedView | undefined
  onEvent: ((event: GameEvent) => void) | undefined
  private readonly worker = new Worker(new URL('./worker/simWorker.ts', import.meta.url), { type: 'module' })
  private readonly answers = new Map<number, (message: FromWorker) => void>()
  private nextId = 0
  private speedBeforePause = 1
  private saveTimer: number | undefined
  private onLoaded: ((isLoaded: boolean) => void) | undefined
  /** From the start of a game until its first status. */
  private isStarting = false
  private lastRequest = 0
  private hasSaveFailed = false
  private isStorageKept = false
  private turn: Turn | undefined
  private readonly otherTabs = new BroadcastChannel(storageName('tower-game'))

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<FromWorker>) => this.receive(data)
    // The last tab that starts to play goes on alone.
    this.otherTabs.onmessage = ({ data }: MessageEvent<Turn>) => this.turn && isLater(data, this.turn) && this.leaveToOtherTab()
    document.addEventListener('visibilitychange', () => document.hidden && this.waitForPlayer())
    window.addEventListener('pagehide', ({ persisted }) => {
      void this.saveAuto()
      if (!persisted && this.status.value) holdPage()
    })
    setInterval(() => this.ui.speed > 0 && void this.saveAuto(), SAVE_INTERVAL_MS)
    window.addEventListener('popstate', () => this.goBack())
  }

  /** Back to the last game, or to the title when it cannot be opened. */
  async resume(): Promise<void> {
    try {
      const saved = await readSave('auto')
      if (saved && (await this.load(saved))) return
      if (saved) await setAutoSaveAside(saved)
      this.ui.isSaveDamaged = saved !== undefined
    } catch {
      this.ui.isSaveDamaged = true
    }
    this.ui.dialog = 'title'
  }

  async newGame(place: PlaceId, isDemanding?: boolean): Promise<void> {
    const left = await this.latestSave()
    await this.keepAsPrevious(left)
    this.startView = undefined
    this.speedBeforePause = 1
    this.send({ type: 'newGame', place, seed: Math.floor(Math.random() * 2 ** 31) + 1, hasTutorial: settings.hasTutorial, isDemanding, autoSavedAt: left?.savedAt })
  }

  startStress(stress: StressOptions): void {
    this.send({ type: 'startStress', seed: 1, stress })
  }

  /** Resolves to false when the save is damaged; the current game is then untouched. */
  async load({ data, checksum, view, speed = 1 }: Pick<SavedGame, 'data' | 'checksum' | 'view' | 'speed'>): Promise<boolean> {
    const left = await this.latestSave()
    this.startView = view
    this.send({ type: 'loadGame', data, checksum, autoSavedAt: left?.savedAt })
    const isLoaded = await new Promise<boolean>((resolve) => (this.onLoaded = resolve))
    if (isLoaded) this.speedBeforePause = speed
    if (isLoaded && left?.checksum !== checksum) {
      await this.keepAsPrevious(left)
      await this.saveAuto()
    }
    return isLoaded
  }

  /** The automatic save, brought up to date when a game is open. */
  private async latestSave(): Promise<SavedGame | undefined> {
    if (this.status.value) await this.saveAuto()
    return readSave('auto').catch(() => undefined)
  }

  /** The next automatic save will not erase it. A game of a few hours does not take the place of a real tower. */
  private async keepAsPrevious(left: SavedGame | undefined): Promise<void> {
    if (!left) return
    const kept = await readSave('previous').catch(() => undefined)
    if (kept && left.summary.tick < TICKS_PER_DAY && kept.summary.tick > left.summary.tick) return
    await writeSave('previous', left).catch(() => this.toastSaveFailure())
  }

  async command(command: Command): Promise<CommandError | undefined> {
    if (this.ui.isElsewhere) return 'unavailable'
    const answer = await this.ask((id) => ({ type: 'command', id, command }))
    const error = answer.type === 'commandResult' ? answer.error : undefined
    if (error) {
      this.toast(refusalText(error, this.status.value?.ground), true)
      this.sound.refuse()
    } else {
      // Odette's own notes are no sign that the player has started again.
      if (command.type !== 'seeSight' && command.type !== 'guide') this.ui.isBack = false
      this.saveTimer ??= window.setTimeout(() => {
        this.saveTimer = undefined
        void this.saveAuto()
      }, SAVE_DELAY_MS)
    }
    return error
  }

  async quote(command: BuildCommand | ResizeCommand): Promise<Quote> {
    const answer = await this.ask((id) => ({ type: 'quote', id, command }))
    return answer.type === 'quoted' ? answer : { cost: 0, error: undefined, cutOffRooms: 0 }
  }

  async advise(shaft: number): Promise<void> {
    this.ui.isAdvising = true
    const answer = await this.ask((id) => ({ type: 'advise', id, shaft }))
    this.ui.isAdvising = false
    if (answer.type === 'advised') this.ui.advice = { ...answer.advice, shaft }
  }

  async save(slot: SaveSlot): Promise<void> {
    if ((await this.store(slot)) === 'stored') this.toast('Partie sauvegardée.')
    else this.toastSaveFailure()
  }

  private async store(slot: SaveSlot): Promise<StoreResult> {
    const speed = this.ui.speed || this.speedBeforePause
    const answer = await this.ask((id) => ({ type: 'store', id, slot, view: this.readView(), speed }))
    return answer.type === 'stored' ? answer.result : 'failed'
  }

  /** An empty ground must not erase the last tower. */
  async saveAuto(): Promise<void> {
    const building = this.building.value
    const isEmpty = !building || building.rooms.length + building.shafts.length + building.stairs.length <= 1
    if (isEmpty || this.ui.isElsewhere) return
    const result = await this.store('auto')
    if (result === 'stored') this.keepStorage()
    if (result === 'newer') this.leaveToOtherTab()
    if (result === 'failed' && !this.hasSaveFailed) this.toastSaveFailure()
    this.hasSaveFailed = result === 'failed'
  }

  /** The browser must not erase the games when it lacks room. */
  private keepStorage(): void {
    if (this.isStorageKept || !('storage' in navigator)) return
    this.isStorageKept = true
    void navigator.storage.persist()
  }

  private leaveToOtherTab(): void {
    this.setSpeed(0)
    this.ui.isElsewhere = true
  }

  private toastSaveFailure(): void {
    this.toast('Sauvegarde impossible : le navigateur refuse le stockage.', true)
  }

  async exportFile(): Promise<void> {
    const saved = await this.ask((id) => ({ type: 'save', id }))
    if (saved.type !== 'saved') return
    const url = URL.createObjectURL(new Blob([toSaveFile(saved.data, saved.checksum)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `partie-jour-${Math.floor(this.tick / 1440) + 1}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  async importText(text: string): Promise<boolean> {
    try {
      if (await this.load(fromSaveFile(text))) return true
    } catch {
      // The message below covers both a foreign file and a damaged one.
    }
    this.toast('Ce fichier n’est pas une sauvegarde valide. La partie en cours n’a pas changé.', true)
    return false
  }

  playBot(vocation: Vocation, untilStar: number): void {
    this.send({ type: 'playBot', vocation, untilStar })
  }

  measureDay(): Promise<DayMeasure> {
    this.send({ type: 'measureDay' })
    return new Promise((resolve) => (this.onDayMeasured = resolve))
  }
  private onDayMeasured: ((measure: DayMeasure) => void) | undefined

  setSpeed(speed: number): void {
    if (this.ui.isElsewhere && speed > 0) return
    if (this.ui.speed > 0) this.speedBeforePause = this.ui.speed
    this.ui.speed = speed
    if (speed > 0) this.ui.isBack = false
    this.setTicksPerSecond(speed * TICKS_PER_SECOND_AT_X1)
  }

  setTicksPerSecond(value: number): void {
    this.ticksPerSecond = value
    this.send({ type: 'setTicksPerSecond', value })
  }

  togglePause(): void {
    this.setSpeed(this.ui.speed === 0 ? this.speedBeforePause : 0)
  }

  /** Out of sight, neither time nor music goes on. The player starts them again. */
  private waitForPlayer(): void {
    if (this.ui.speed > 0) {
      this.setSpeed(0)
      this.ui.isBack = true
    }
    this.sound.rest()
    void this.saveAuto()
  }

  showTitle(): void {
    this.setSpeed(0)
    void this.saveAuto()
    this.ui.dialog = 'title'
  }

  select(target: Target | undefined): void {
    if (target) this.ui.panel = undefined
    this.ui.selected = target
    this.ui.advice = undefined
    this.send({ type: 'select', target })
  }

  setTool(tool: Tool | undefined): void {
    this.ui.tool = tool
    this.ui.hint = undefined
    if (!tool) return
    this.select(undefined)
    this.ui.panel = 'build'
  }

  /** Without a panel, the tower alone: nothing stays selected either. */
  openPanel(panel: Panel | undefined): void {
    if (panel !== 'build') this.setTool(undefined)
    this.select(undefined)
    this.ui.panel = panel
    // The header of a phone stays above the menu and the report.
    if (panel) this.ui.dialog = undefined
  }

  /** Opens the requests on this one. */
  openRequest(id: number): void {
    this.openPanel('requests')
    this.ui.askedRequest = id
  }

  /** The Back key of a phone closes what is open, or opens the menu. From the title screen, it leaves the page. */
  private goBack(): void {
    const { dialog, panel, tool, selected } = this.ui
    if (dialog === 'title') {
      history.back()
      return
    }
    if (dialog) this.ui.dialog = undefined
    else if (panel || tool || selected) {
      if (panel === 'views') this.setOverlay('none')
      if (panel === 'requests') settings.isRequestBoardOpen = false
      this.openPanel(undefined)
    } else this.ui.dialog = 'menu'
    this.holdBackKey()
  }

  /** One more entry in the history: Back removes it instead of leaving the page. */
  private holdBackKey(): void {
    if (!history.state?.isPlaying) history.pushState({ isPlaying: true }, '')
  }

  setOverlay(overlay: Overlay): void {
    this.ui.overlay = overlay
    this.send({ type: 'setOverlay', overlay })
  }

  toast(text: string, isError = false): void {
    if (this.ui.toasts.some((toast) => toast.text === text)) return
    const id = this.nextId++
    this.ui.toasts.push({ id, text, isError })
    setTimeout(() => (this.ui.toasts = this.ui.toasts.filter((toast) => toast.id !== id)), TOAST_MS)
  }

  private send(message: ToWorker, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, { transfer })
  }

  private ask(message: (id: number) => ToWorker): Promise<FromWorker> {
    const id = this.nextId++
    this.send(message(id))
    return new Promise((resolve) => this.answers.set(id, resolve))
  }

  private receive(message: FromWorker): void {
    switch (message.type) {
      case 'started':
        forgetCelebrations()
        this.playback.clear()
        this.current = undefined
        this.ui.selected = undefined
        this.ui.tool = undefined
        this.lastRequest = 0
        this.forgetNewRequests()
        this.ui.panel = settings.isRequestBoardOpen ? 'requests' : undefined
        this.setOverlay('none')
        this.holdBackKey()
        this.isStarting = true
        this.ui.isElsewhere = false
        this.ui.isSaveDamaged = false
        this.onStarted?.(message.isLoaded)
        this.ui.isBack = message.isLoaded
        this.turn = { at: Date.now(), number: Math.random() }
        this.otherTabs.postMessage(this.turn)
        break
      case 'loadFailed':
        this.onLoaded?.(false)
        this.onLoaded = undefined
        break
      case 'building':
        this.building.value = message.view
        if (this.isStarting) this.ui.linkedRoom = roomOnTwoFloors(message.view)
        break
      case 'tick': {
        const { tick, peopleCount } = message
        this.current = new Snapshot(message.buffer)
        this.tick = tick
        this.peopleCount = peopleCount
        const unused = this.playback.receive({ tick, peopleCount, snapshot: this.current }, performance.now())
        if (unused) this.send({ type: 'returnBuffer', buffer: unused.buffer }, [unused.buffer])
        break
      }
      case 'status':
        this.status.value = message.status
        this.noteArrivals(message.status.requests)
        if (this.isStarting) {
          this.isStarting = false
          this.onLoaded?.(true)
          this.onLoaded = undefined
        }
        this.tellResignations(message.status.events)
        for (const event of message.status.events) this.react(event)
        break
      case 'dayMeasured':
        this.onDayMeasured?.(message.measure)
        break
      default:
        this.answers.get(message.id)?.(message)
        this.answers.delete(message.id)
    }
  }

  /** Those of a game that opens are no news. Those that arrive under the eyes of the player need no notice. */
  private noteArrivals(requests: Request[]): void {
    const ids = requests.map(({ id }) => id)
    const arrived = ids.filter((id) => id > this.lastRequest)
    if (arrived.length === 0) return
    this.lastRequest = Math.max(...arrived)
    if (this.isStarting) return
    // Those that ended before being read go with the next arrival.
    this.ui.newRequests = [...this.ui.newRequests.filter((id) => ids.includes(id)), ...arrived]
    if (this.ui.panel !== 'requests') this.ui.announcedRequests.push(...arrived)
  }

  readRequest(id: number): void {
    this.ui.newRequests = this.ui.newRequests.filter((other) => other !== id)
  }

  forgetNewRequests(): void {
    this.ui.newRequests = []
    this.ui.announcedRequests = []
    this.ui.askedRequest = undefined
  }

  private finish(): void {
    settings.finishedTowers++
    const { place, isDemanding } = this.status.value!
    if (isDemanding && !settings.demandingPlaces.includes(place)) settings.demandingPlaces = [...settings.demandingPlaces, place]
    settleGains()
    this.setSpeed(0)
    this.ui.dialog = 'finished'
  }

  /** One notice for all the trades: the tower stays in sight. */
  private tellResignations(events: GameEvent[]): void {
    const resigned = events.filter((event) => event.type === 'resigned')
    if (resigned.length > 0) this.toast(resignedText(resigned), true)
  }

  private react(event: GameEvent): void {
    // The room that Odette asked for is built: the same one again, still in hand, would hide what she says next.
    if (event.type === 'guideStep' && this.ui.tool && (event.step === 'lift' || ROOM_OF_STEP[event.step])) this.openPanel(undefined)
    if (event.type === 'success' || event.type === 'expired' || event.type === 'guideStep') {
      // Nothing comes over what is being placed: the board remembers it.
      if (event.type !== 'expired' || !this.ui.tool) celebrate(event)
      return
    }
    // Two of them may come at the same midnight: each one is heard when it is seen.
    if (event.type === 'star' || event.type === 'feat') openMoment(event)
    else this.sound.play(event)
    if (event.type === 'storm') {
      const { name, about } = stormText('coming', this.status.value!)
      this.toast(`${name}. ${about}`)
    }
    if (event.type === 'wagesUnpaid') this.toast(UNPAID_TEXT, true)
    if (event.type === 'peace') this.toast(peaceText(event))
    if (event.type === 'cleared' && event.find) this.toast(foundText(event.find))
    if (event.type === 'finished') this.finish()
    if (event.type === 'incident' && settings.slowOnIncident && this.ui.speed > 1) this.setSpeed(1)
    this.onEvent?.(event)
  }
}
