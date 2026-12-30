import { ref, shallowRef } from 'vue'
import { HALL_LEVEL_STEP, type RoomType } from '../data/catalog.ts'
import type { FigureName } from '../data/figures.ts'
import type { Game } from '../game.ts'
import type { Target } from '../sim/commands.ts'
import type { BuildingView } from '../worker/protocol.ts'
import type { PointerControls } from '../ui/pointer.ts'
import { PlaceSheets, loadIndex, loadTowerAtlas, type Picture, type TowerAtlas } from './atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX, type LightState } from './atlas/types.ts'
import type { Camera } from './camera.ts'
import { floorStep } from './floorNumbers.ts'
import { drawPlan, layoutPlan } from './plan.ts'
import type { TowerProblem } from './problems.ts'
import { usualPictures } from './placedRooms.ts'
import type { TowerView } from './towerView.ts'
import {
  PROBLEM_KINDS, type Direction, type FloorMark, type Insets, type Place, type PlanLayout, type Problem, type ProblemGroup, type ScreenRect, type ViewApi,
} from './viewApi.ts'

/** Directions and distances of the problems follow the view at this pace. */
const GROUPS_INTERVAL_MS = 120
const FIGURE_GESTURE = 'idle'

/** The ViewApi: what the interface asks of the camera, the tower and the controls. */
export class View implements ViewApi {
  readonly loadProgress = ref(0)
  readonly loadError = ref(false)
  readonly isTitleReady = ref(false)
  readonly zoom = ref(1)
  readonly isFar = ref(false)
  readonly isWholeTower = ref(false)
  readonly canZoomIn = ref(true)
  readonly canZoomOut = ref(true)
  readonly problems = shallowRef<ProblemGroup[]>([])
  readonly repairs = shallowRef<Problem[]>([])
  hasFloorNumbers = false
  readonly input: PointerControls['input']
  readonly placement: PointerControls['placement']
  readonly hoveredShaft: PointerControls['resizer']['hovered']
  readonly pulledShaft: PointerControls['resizer']['pulled']
  /** Set once the atlas is loaded. */
  tower: TowerView | undefined
  /** The title screen only needs a landscape: it is shown before the heavy pages of the tower are asked for. */
  onSheets: ((sheets: PlaceSheets) => Promise<void>) | undefined
  onLoaded: ((atlas: TowerAtlas) => void) | undefined
  private readonly game: Game
  private readonly camera: Camera
  private readonly controls: PointerControls
  private atlas: TowerAtlas | undefined
  private readonly listeners = new Set<() => void>()
  private shownVersion = -1
  private shownProblems: readonly TowerProblem[] = []
  private shownGhost: PointerControls['ghost']
  private groupsUpdatedAt = 0
  private isGroupsOld = true
  private viewBeforeTower: { x: number; level: number; zoom: number } | undefined
  private hasOwnLabels = false

  constructor(game: Game, camera: Camera, controls: PointerControls) {
    this.game = game
    this.camera = camera
    this.controls = controls
    this.input = controls.input
    this.placement = controls.placement
    this.hoveredShaft = controls.resizer.hovered
    this.pulledShaft = controls.resizer.pulled
  }

  async load(): Promise<void> {
    this.loadError.value = false
    try {
      const index = await loadIndex()
      await this.onSheets?.(new PlaceSheets(index))
      this.isTitleReady.value = true
      // The last step, building the textures, is not finished when the pages are here.
      this.atlas = await loadTowerAtlas(index, (progress) => (this.loadProgress.value = progress * 0.99))
      this.onLoaded?.(this.atlas)
      this.loadProgress.value = 1
    } catch (error) {
      console.warn('Atlas not loaded', error)
      this.loadError.value = true
    }
  }

  retryLoading(): void {
    if (this.loadError.value) void this.load()
  }

  /** To call at every frame, once the camera has moved. */
  update(now: number): void {
    const { camera, tower } = this
    const hasMoved = camera.version !== this.shownVersion
    const hasNewProblems = tower !== undefined && tower.problems !== this.shownProblems
    if (hasMoved || hasNewProblems) this.isGroupsOld = true
    if (this.isGroupsOld && now - this.groupsUpdatedAt > GROUPS_INTERVAL_MS) {
      this.isGroupsOld = false
      this.groupsUpdatedAt = now
      this.updateGroups()
    }
    if (!hasMoved && !hasNewProblems && this.controls.ghost === this.shownGhost) return
    this.shownGhost = this.controls.ghost
    this.shownVersion = camera.version
    this.shownProblems = tower?.problems ?? []
    this.zoom.value = camera.zoom
    this.isFar.value = camera.farShare > 0.5
    this.isWholeTower.value = camera.isWholeTower
    this.canZoomIn.value = camera.canZoomIn
    this.canZoomOut.value = !camera.isWholeTower
    for (const listener of this.listeners) listener()
  }

  /* ---- Camera ---- */

  setInsets(insets: Insets): void {
    this.camera.setInsets(insets, this.waitingGhost)
  }

  /** What waits for a confirmation must stay in sight, in art pixels. */
  get waitingGhost(): ScreenRect | undefined {
    const { ghost, placement } = this.controls
    return ghost && placement.value && this.tower?.areaOfGhost(ghost)
  }

  zoomBy(steps: 1 | -1): void {
    this.camera.zoomBySteps(steps)
  }

  fitTower(): void {
    if (!this.camera.isWholeTower) this.viewBeforeTower = this.camera.place
    this.camera.fitTower()
  }

  leaveWholeTower(): void {
    const before = this.viewBeforeTower
    this.viewBeforeTower = undefined
    if (before) this.camera.centerOn(before.x, before.level, before.zoom)
    else this.camera.zoomBySteps(1)
  }

  centerOn(x: number, level: number): void {
    this.camera.centerOn(x, level)
  }

  aimedLevel(): number {
    return this.camera.aimedLevel
  }

  onMove(callback: () => void): () => void {
    this.listeners.add(callback)
    return () => this.listeners.delete(callback)
  }

  rectOf(target: Target): ScreenRect | undefined {
    const area = this.tower?.areaOf(target)
    return area && this.toScreen(area)
  }

  screenOf(x: number, level: number): { x: number; y: number } {
    return this.camera.screenOf((x + 0.5) * CELL_PX, (this.camera.topLevel - level + 0.5) * LEVEL_PX)
  }

  private toScreen({ x, y, width, height }: ScreenRect): ScreenRect {
    const { zoom } = this.camera
    return { ...this.camera.screenOf(x, y), width: width * zoom, height: height * zoom }
  }

  /* ---- Marks around the tower ---- */

  floorMarks(): FloorMark[] {
    const view = this.building
    if (!view) return []
    const { camera } = this
    const height = LEVEL_PX * camera.zoom
    const step = floorStep(camera.zoom)
    const { floors, basements } = view.size
    const highest = Math.min(floors - 1, camera.cellAt(0, 0).floor)
    const lowest = Math.max(-basements, camera.cellAt(0, camera.viewHeight * camera.zoom).floor)
    const problemAt = new Map((this.tower?.problems ?? []).map(({ floor, kind }) => [floor, kind]))
    const marks: FloorMark[] = []
    for (let floor = highest; floor >= lowest; floor--) {
      if (floor % step !== 0) continue
      marks.push({
        floor, height, bottom: camera.screenOf(0, (floors - floor) * LEVEL_PX).y,
        isHall: floor >= 0 && floor % HALL_LEVEL_STEP === 0, problem: step === 1 ? problemAt.get(floor) : undefined,
      })
    }
    return marks
  }

  private updateGroups(): void {
    const { x, y, width, height } = this.camera.freeArea
    const middle = { x: x + width / 2, y: y + height / 2 }
    const seen = (this.tower?.problems ?? []).map((problem) => {
      const area = this.toScreen(problem.area)
      return { problem, area, distance: Math.hypot(area.x + area.width / 2 - middle.x, area.y + area.height / 2 - middle.y) }
    })
    const groups: ProblemGroup[] = []
    for (const kind of PROBLEM_KINDS) {
      const own = seen.filter(({ problem }) => problem.kind === kind).sort((a, b) => a.distance - b.distance)
      if (own.length === 0) continue
      const isUrgent = kind === 'breakdown' && own.some(({ problem: { incident } }) => incident && this.canRepair(incident.request))
      groups.push({ kind, problems: own.map(({ problem }) => problem), isUrgent, ...this.wayTo(own[0].area) })
    }
    if (JSON.stringify(groups) !== JSON.stringify(this.problems.value)) this.problems.value = groups
    const repairs = this.tower?.repairs ?? []
    if (JSON.stringify(repairs) !== JSON.stringify(this.repairs.value)) this.repairs.value = repairs
  }

  private canRepair(id: number): boolean {
    return this.game.status.value?.requests.some((request) => request.id === id && !request.isAccepted) ?? false
  }

  /** On which side a part of the tower is when it is out of the free area. */
  private wayTo({ x, y, width, height }: ScreenRect): { direction?: Direction; distance: number } {
    const free = this.camera.freeArea
    const [middleX, middleY] = [x + width / 2, y + height / 2]
    const floorPx = LEVEL_PX * this.camera.zoom
    const cellPx = CELL_PX * this.camera.zoom
    if (middleY < free.y) return { direction: 'up', distance: Math.ceil((free.y - middleY) / floorPx) }
    if (middleY > free.y + free.height) return { direction: 'down', distance: Math.ceil((middleY - free.y - free.height) / floorPx) }
    if (middleX < free.x) return { direction: 'left', distance: Math.ceil((free.x - middleX) / cellPx) }
    if (middleX > free.x + free.width) return { direction: 'right', distance: Math.ceil((middleX - free.x - free.width) / cellPx) }
    return { distance: 0 }
  }

  showProblem({ x, level }: Problem): void {
    this.camera.centerOn(x, level)
  }

  glow(target: Target): void {
    const area = this.tower?.areaOf(target)
    if (area) this.tower?.marks.startGlow(area, performance.now())
  }

  pointAt(place: Place): void {
    const area = place.kind === 'floor' ? this.tower?.areaOfFloor(place.level) : this.tower?.areaOf(place)
    if (area) this.tower?.marks.startGlow(area, performance.now(), true)
  }

  get hasOwnFarLabels(): boolean {
    return this.hasOwnLabels
  }

  set hasOwnFarLabels(value: boolean) {
    this.hasOwnLabels = value
    if (this.tower) this.tower.marks.hasOwnFarLabels = value
  }

  /* ---- Plan ---- */

  drawPlan(canvas: HTMLCanvasElement): void {
    const view = this.building
    if (view && this.tower) drawPlan(canvas, { view, rooms: this.tower.rooms, problems: this.tower.problems })
  }

  planLayout(width: number, height: number): PlanLayout {
    const view = this.building
    if (!view) return { visible: { x: 0, y: 0, width: 0, height: 0 }, marks: [], floors: [] }
    return layoutPlan(width, height, { view, problems: this.tower?.problems ?? [] }, this.camera)
  }

  goToPlanPoint(x: number, y: number, width: number, height: number): void {
    const view = this.building
    if (!view) return
    const levels = view.size.floors + view.size.basements
    this.camera.centerOn((x / width) * view.size.width, levels - 0.5 - (y / height) * levels)
  }

  private get building(): BuildingView | undefined {
    return this.game.building.value
  }

  /* ---- Building ---- */

  placeGhost(x?: number, floor?: number): void {
    this.controls.placeGhost(x, floor)
  }

  nudgeGhost(cells: number, floors: number): void {
    this.controls.nudgeGhost(cells, floors)
  }

  stretchGhost(end: 'top' | 'bottom', floors: number): void {
    this.controls.stretchGhost(end, floors)
  }

  confirmGhost(): Promise<boolean> {
    return this.controls.confirmGhost()
  }

  cancelGhost(): void {
    this.controls.clearGhost()
  }

  answerPull(isAccepted: boolean): void {
    void this.controls.resizer.answer(isAccepted)
  }

  ghostRect(): ScreenRect | undefined {
    const { ghost } = this.controls
    const area = ghost && this.tower?.areaOfGhost(ghost)
    return area && this.toScreen(area)
  }

  /* ---- Pictures ---- */

  drawRoomPicture(canvas: HTMLCanvasElement, room: RoomType, isLit = true): void {
    const pictures = this.atlas && usualPictures(this.atlas, room, this.building?.place)
    if (!pictures) return
    const state: LightState = isLit ? 'nightOn' : 'nightOff'
    canvas.width = pictures.art.width
    canvas.height = pictures.art.height
    paint(canvas, pictures.back[state])
    if (pictures.front) paint(canvas, pictures.front[state])
  }

  drawFigurePicture(canvas: HTMLCanvasElement, figure: FigureName): void {
    const body = this.atlas?.bodies.find(({ art }) => art.group === figure)
    const picture = body?.gestures.get(FIGURE_GESTURE)?.pictures[0]
    if (picture) paintAlone(canvas, picture)
  }

  drawPartPicture(canvas: HTMLCanvasElement, part: string): boolean {
    const picture = this.atlas?.part(`${this.building?.place}.${part}`) ?? this.atlas?.part(part)
    if (picture) paintAlone(canvas, picture)
    return picture !== undefined
  }
}

function paint(canvas: HTMLCanvasElement, { texture, offsetX, offsetY, width, height }: Picture): void {
  const { x, y } = texture.frame
  canvas.getContext('2d')!.drawImage(texture.source.resource as ImageBitmap, x, y, width, height, offsetX, offsetY, width, height)
}

function paintAlone(canvas: HTMLCanvasElement, picture: Picture): void {
  canvas.width = picture.width
  canvas.height = picture.height
  paint(canvas, { ...picture, offsetX: 0, offsetY: 0 })
}
