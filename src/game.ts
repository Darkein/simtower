import { reactive, shallowRef } from 'vue'
import { REQUEST_TEXTS } from './data/requestTexts.ts'
import { ERROR_TEXTS, STORM_TEXTS, formatMoney } from './data/texts.ts'
import type { Advice } from './sim/advisor.ts'
import type { RoomType, ShaftKind } from './data/catalog.ts'
import type { PlaceId } from './data/places.ts'
import type { Vocation } from './data/policies.ts'
import type { StressOptions } from './data/scenes.ts'
import type { BuildCommand, Command, CommandError, Target } from './sim/commands.ts'
import { fromSaveFile, toSaveFile, type SaveData } from './sim/save.ts'
import type { GameEvent } from './sim/world.ts'
import { Sound } from './audio/sound.ts'
import { settings } from './storage/settings.ts'
import { readSave, writeSave, type SaveSlot, type SavedGame } from './storage/saves.ts'
import {
  Snapshot, TICKS_PER_SECOND_AT_X1, type BuildingView, type DayMeasure, type FromWorker, type GameStatus, type Overlay, type ToWorker,
} from './worker/protocol.ts'

export type Tool = { kind: 'room'; room: RoomType } | { kind: 'shaft'; shaft: ShaftKind } | { kind: 'stairs' } | { kind: 'demolish' }
export type Dialog = 'title' | 'menu' | 'report' | 'policy' | 'finished'
/** What stands beside the tower without stopping the game. One at a time. */
export type Panel = 'build' | 'requests' | 'reviews' | 'views' | 'goals'
export interface Notice {
  id: number
  text: string
  isError: boolean
}

const TOAST_MS = 4000
const SAVE_DELAY_MS = 3000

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
    /** `target` is what a click would demolish; `isConfirming` once it has been clicked a first time. */
    hint: undefined as { text: string; isError: boolean; x: number; y: number; target?: Target; isConfirming?: boolean } | undefined,
    toasts: [] as Notice[],
    advice: undefined as (Advice & { shaft: number }) | undefined,
    isAdvising: false,
  })
  readonly sound = new Sound()
  previous: Snapshot | undefined
  current: Snapshot | undefined
  tick = 0
  peopleCount = 0
  tickReceivedAt = 0
  ticksPerSecond = 0
  onStarted: (() => void) | undefined
  onEvent: ((event: GameEvent) => void) | undefined
  private readonly worker = new Worker(new URL('./worker/simWorker.ts', import.meta.url), { type: 'module' })
  private readonly answers = new Map<number, (message: FromWorker) => void>()
  private nextId = 0
  private speedBeforePause = 1
  private saveTimer: number | undefined
  private onLoaded: ((isLoaded: boolean) => void) | undefined

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<FromWorker>) => this.receive(data)
    document.addEventListener('visibilitychange', () => document.hidden && void this.saveAuto())
    window.addEventListener('popstate', () => this.goBack())
  }

  async newGame(place: PlaceId): Promise<void> {
    await this.keepAsPrevious(await this.latestSave())
    this.send({ type: 'newGame', place, seed: Math.floor(Math.random() * 2 ** 31) + 1, hasTutorial: settings.hasTutorial })
  }

  startStress(stress: StressOptions): void {
    this.send({ type: 'startStress', seed: 1, stress })
  }

  /** Resolves to false when the save is damaged; the current game is then untouched. */
  async load(data: SaveData, checksum: string): Promise<boolean> {
    const left = await this.latestSave()
    this.send({ type: 'loadGame', data, checksum })
    const isLoaded = await new Promise<boolean>((resolve) => (this.onLoaded = resolve))
    if (isLoaded && left?.checksum !== checksum) await this.keepAsPrevious(left)
    return isLoaded
  }

  /** The automatic save, brought up to date when a game is open. */
  private async latestSave(): Promise<SavedGame | undefined> {
    if (this.status.value) await this.saveAuto()
    return readSave('auto').catch(() => undefined)
  }

  /** The next automatic save will not erase it. */
  private async keepAsPrevious(left: SavedGame | undefined): Promise<void> {
    if (left) await writeSave('previous', left).catch(() => this.toastSaveFailure())
  }

  async command(command: Command): Promise<CommandError | undefined> {
    const answer = await this.ask((id) => ({ type: 'command', id, command }))
    const error = answer.type === 'commandResult' ? answer.error : undefined
    if (error) {
      this.toast(ERROR_TEXTS[error], true)
      this.sound.refuse()
    } else {
      this.saveTimer ??= window.setTimeout(() => {
        this.saveTimer = undefined
        void this.saveAuto()
      }, SAVE_DELAY_MS)
    }
    return error
  }

  async quote(command: BuildCommand): Promise<{ cost: number; error: CommandError | undefined }> {
    const answer = await this.ask((id) => ({ type: 'quote', id, command }))
    return answer.type === 'quoted' ? answer : { cost: 0, error: undefined }
  }

  async advise(shaft: number): Promise<void> {
    this.ui.isAdvising = true
    const answer = await this.ask((id) => ({ type: 'advise', id, shaft }))
    this.ui.isAdvising = false
    if (answer.type === 'advised') this.ui.advice = { ...answer.advice, shaft }
  }

  async save(slot: SaveSlot): Promise<void> {
    const saved = await this.capture()
    if (!saved) return
    try {
      await writeSave(slot, saved)
      if (slot !== 'auto') this.toast('Partie sauvegardée.')
    } catch {
      this.toastSaveFailure()
    }
  }

  /** An empty ground must not erase the last tower. */
  private async saveAuto(): Promise<void> {
    const building = this.building.value
    const isEmpty = !building || building.rooms.length + building.shafts.length + building.stairs.length <= 1
    if (!isEmpty) await this.save('auto')
  }

  private toastSaveFailure(): void {
    this.toast('Sauvegarde impossible : le navigateur refuse le stockage.', true)
  }

  async exportFile(): Promise<void> {
    const saved = await this.capture()
    if (!saved) return
    const url = URL.createObjectURL(new Blob([toSaveFile(saved.data, saved.checksum)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `tour-jour-${Math.floor(saved.summary.tick / 1440) + 1}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  async importText(text: string): Promise<boolean> {
    try {
      const { data, checksum } = fromSaveFile(text)
      if (await this.load(data, checksum)) return true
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
    if (this.ui.speed > 0) this.speedBeforePause = this.ui.speed
    this.ui.speed = speed
    this.setTicksPerSecond(speed * TICKS_PER_SECOND_AT_X1)
  }

  setTicksPerSecond(value: number): void {
    this.ticksPerSecond = value
    this.send({ type: 'setTicksPerSecond', value })
  }

  togglePause(): void {
    this.setSpeed(this.ui.speed === 0 ? this.speedBeforePause : 0)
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

  private async capture(): Promise<SavedGame | undefined> {
    const status = this.status.value
    const answer = await this.ask((id) => ({ type: 'save', id }))
    if (answer.type !== 'saved' || !status) return undefined
    const { tick, star, money, population, place } = status
    return { data: answer.data, checksum: answer.checksum, savedAt: Date.now(), summary: { tick, star, money, population, place } }
  }

  private receive(message: FromWorker): void {
    switch (message.type) {
      case 'started':
        this.previous = undefined
        this.current = undefined
        this.ui.selected = undefined
        this.ui.tool = undefined
        this.ui.panel = settings.isRequestBoardOpen ? 'requests' : undefined
        this.setOverlay('none')
        this.holdBackKey()
        this.onLoaded?.(true)
        this.onLoaded = undefined
        this.onStarted?.()
        break
      case 'loadFailed':
        this.onLoaded?.(false)
        this.onLoaded = undefined
        break
      case 'building':
        this.building.value = message.view
        break
      case 'tick':
        if (this.previous) this.send({ type: 'returnBuffer', buffer: this.previous.buffer }, [this.previous.buffer])
        this.previous = this.current
        this.current = new Snapshot(message.buffer)
        this.tick = message.tick
        this.peopleCount = message.peopleCount
        this.tickReceivedAt = performance.now()
        break
      case 'status':
        this.status.value = message.status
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

  private finish(): void {
    settings.finishedTowers++
    this.setSpeed(0)
    this.ui.dialog = 'finished'
  }

  private react(event: GameEvent): void {
    this.sound.play(event)
    if (event.type === 'dayEnd') void this.saveAuto()
    if (event.type === 'success') {
      const result = event.money > 0 ? `+${formatMoney(event.money)}` : 'c’est fait !'
      this.toast(`« ${REQUEST_TEXTS[event.template].title} » : ${result}`)
    }
    if (event.type === 'star') this.toast(`${event.star}e étoile obtenue ! De nouvelles pièces s’ouvrent, et les travaux coûtent plus cher.`)
    if (event.type === 'storm') this.toast(`${STORM_TEXTS.coming.name}. ${STORM_TEXTS.coming.about}`)
    if (event.type === 'finished') this.finish()
    if (event.type === 'incident' && settings.slowOnIncident && this.ui.speed > 1) this.setSpeed(1)
    this.onEvent?.(event)
  }
}
