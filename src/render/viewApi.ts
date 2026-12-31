/**
 * Everything the interface may ask of the tower on screen. `main.ts` gives one ViewApi to App.vue, as its `view` prop.
 *
 * - Lengths and positions named "screen" are CSS pixels from the top left corner of the canvas, which fills the window.
 * - `x` counts cells from the left of the ground, `level` counts from the deepest basement, `floor` from the ground (0).
 * - What changes at every frame while the view moves is read with a method, inside `onMove`. What changes rarely is a ref.
 * - Everything works before the atlas is loaded and before a game is started: lists are empty, drawings do nothing.
 */
import type { Ref, ShallowRef } from 'vue'
import type { RoomType } from '../data/catalog.ts'
import type { FigureName } from '../data/figures.ts'
import type { ConflictTemplate, IncidentTemplate } from '../data/requests.ts'
import type { BuildCommand, CommandError, Target } from '../sim/commands.ts'

/** The signs of the problems, always in this order. */
export const PROBLEM_KINDS = ['breakdown', 'wait', 'staff', 'noise', 'dirt'] as const
export type ProblemKind = (typeof PROBLEM_KINDS)[number]

export interface Problem {
  /** The same as long as the problem lasts. */
  key: string
  kind: ProblemKind
  /** Somebody takes care of it, of the staff or from outside: it is no longer a problem for the player. */
  isInHand?: boolean
  /** Middle of the room, of the shaft or of the queue. */
  x: number
  level: number
  floor: number
  /** What to select, when there is something to select. */
  target?: Target
  room?: RoomType
  /** Set when an incident causes it: the matching request is `GameStatus.requests` with this id. */
  incident?: { template: IncidentTemplate | ConflictTemplate; request: number }
  /** For a queue: the longest present wait and how many people lose patience. */
  minutes?: number
  people?: number
}

/** Something that stands in the tower, or a whole floor, by its level. Where several buildings stand, `x` is a cell of the one that is meant. */
export type Place = Target | { kind: 'floor'; level: number; x?: number }

/** Where a problem is when it cannot be seen. */
export type Direction = 'up' | 'down' | 'left' | 'right'

export interface ProblemGroup {
  kind: ProblemKind
  /** Nearest to the middle of the view first. Never empty. */
  problems: Problem[]
  /** A breakdown that can be repaired: the red key. */
  isUrgent: boolean
  /** Missing when the nearest one is on screen. */
  direction?: Direction
  /** Floors between the nearest one and the edge of the view, cells for left and right. */
  distance: number
}

export interface FloorMark {
  floor: number
  /** Screen position of the slab under the floor, and height of the floor. */
  bottom: number
  height: number
  /** A floor that may hold a hall. */
  isHall: boolean
  problem?: ProblemKind
}

/** The part of the canvas that panels cover, in screen pixels from each side. */
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

export interface ScreenRect {
  x: number
  y: number
  width: number
  height: number
}

/** What is about to be built or demolished, waiting for a confirmation. Touch screens only: a mouse builds with a click. */
export interface Placement {
  /** Missing while demolishing. */
  command?: BuildCommand
  /** Set while demolishing. */
  target?: Target
  bottomFloor: number
  topFloor: number
  cost: number
  error?: CommandError
  /** Nobody could go there: no elevator serves this floor. */
  isOutOfReach?: boolean
  /** Sentence for the player: the floors, then the price or the reason why it is impossible. */
  text: string
  canConfirm: boolean
  /** Its price is on its way: a confirmation waits for it. */
  isAsking?: boolean
}

export type ShaftEnd = 'top' | 'bottom'

export interface HoveredShaft {
  shaft: number
  /** Set when a press would grab it. */
  end?: ShaftEnd
}

/** A lift while the player pulls one of its ends. Its floors are those it would have. */
export interface PulledShaft {
  shaft: number
  end: ShaftEnd
  bottom: number
  top: number
  isChanged: boolean
  /** An express lift would not stop at this end yet. */
  isWithoutHall: boolean
  /** Why the end cannot follow the pointer further. */
  limit?: string
  /** Below zero when it gives money back. */
  cost: number
  error?: CommandError
  /** Rooms that nobody could reach any more. */
  cutOffRooms: number
  /** Free cells that would be left under the ground, where they are counted, or in a building that takes no other floor. */
  basementCellsLeft?: number
  cellsLeft?: number
  /** Released, but some rooms would be cut off: the player has to say so. */
  isConfirming?: boolean
}

/** Positions on a plan drawn by `drawPlan`, in CSS pixels of its canvas. */
export interface PlanLayout {
  /** The part of the tower on screen. */
  visible: ScreenRect
  marks: { kind: ProblemKind; x: number; y: number }[]
  floors: { floor: number; y: number; isHall: boolean }[]
}

export interface ViewApi {
  /** 0 to 1. The tower can be shown once it is 1. */
  readonly loadProgress: Readonly<Ref<number>>
  /** The landscape behind the title is here: the title can be shown while the tower is still loading. */
  readonly isTitleReady: Readonly<Ref<boolean>>
  /** Why the pictures could not be loaded, then `retryLoading` starts again. */
  readonly loadError: Readonly<Ref<boolean>>
  retryLoading(): void

  /* ---- Camera ---- */
  /** Tell it whenever a panel changes the free area; the tower keeps its place under the player's eyes. */
  setInsets(insets: Insets): void
  /** Screen pixels per art pixel. */
  readonly zoom: Readonly<Ref<number>>
  /** The far view: rooms are flat colours and only the problems stand out. */
  readonly isFar: Readonly<Ref<boolean>>
  readonly isWholeTower: Readonly<Ref<boolean>>
  readonly canZoomIn: Readonly<Ref<boolean>>
  readonly canZoomOut: Readonly<Ref<boolean>>
  /** One step nearer (1) or further (-1), around the middle of the free area. */
  zoomBy(steps: 1 | -1): void
  fitTower(): void
  /** Back to the zoom used before `fitTower`. */
  leaveWholeTower(): void
  /** Brings a cell to the middle of the free area, near enough to see the rooms. */
  centerOn(x: number, level: number): void
  /** Calls back once per frame in which the view, the building, the problems or the ghost changed. Returns the way to stop. */
  onMove(callback: () => void): () => void
  /** Screen area of a room, a shaft or stairs, even out of the screen. Useful to hang a panel or a label. */
  rectOf(target: Target): ScreenRect | undefined
  /** Level in the middle of what can be seen, once the view has arrived. */
  aimedLevel(): number
  /** Screen position of the middle of a cell. */
  screenOf(x: number, level: number): { x: number; y: number }

  /* ---- Marks around the tower ---- */
  /** The floors on screen, from top to bottom. When floors are narrow, only one in 5 or 15 is given. */
  floorMarks(): FloorMark[]
  /** One group per kind that has problems, in the order of PROBLEM_KINDS. */
  readonly problems: Readonly<ShallowRef<ProblemGroup[]>>
  /** The incidents that a technician takes care of, with the place where he works. */
  readonly repairs: Readonly<ShallowRef<Problem[]>>
  showProblem(problem: Problem): void
  /** Lights up a room, a shaft or stairs for a moment, after a success. */
  glow(target: Target): void
  /** Frames a part of the tower for a few seconds, to tell which one is meant. */
  pointAt(place: Place): void
  /** Set it when the interface writes its own labels beside the tower in the far view: the numbers in the tower go away. */
  hasOwnFarLabels: boolean
  /** Set it when the interface has no ruler: the tower writes its floors at the back of the shafts. */
  hasFloorNumbers: boolean

  /* ---- Plan ---- */
  /** Paints the whole tower in a canvas; the interface chooses its size (`width` and `height` attributes). Cheap: call it once a second. */
  drawPlan(canvas: HTMLCanvasElement): void
  /** Where the frame, the signs and the numbers go, for a plan of this CSS size. */
  planLayout(width: number, height: number): PlanLayout
  /** The player touched the plan: the view goes there. */
  goToPlanPoint(x: number, y: number, width: number, height: number): void

  /* ---- Building ---- */
  /** The last thing the player used. Buttons to place and confirm are needed for 'touch'. */
  readonly input: Readonly<Ref<'mouse' | 'touch'>>
  /** The tool itself is `game.setTool`. */
  readonly placement: Readonly<ShallowRef<Placement | undefined>>
  /** Puts what the current tool builds near a cell, or near the middle of the free area. */
  placeGhost(x?: number, floor?: number): void
  /** The arrow buttons: moves it by some cells and some floors. */
  nudgeGhost(cells: number, floors: number): void
  /** For a shaft: moves one of its ends by some floors. */
  stretchGhost(end: 'top' | 'bottom', floors: number): void
  /** Builds or demolishes. Resolves to false when it was refused. */
  confirmGhost(): Promise<boolean>
  cancelGhost(): void
  /** The lift under the mouse. */
  readonly hoveredShaft: Readonly<ShallowRef<HoveredShaft | undefined>>
  readonly pulledShaft: Readonly<ShallowRef<PulledShaft | undefined>>
  /** The answer when the pulled lift waits for a confirmation. */
  answerPull(isAccepted: boolean): void
  /** Screen area of the ghost. */
  ghostRect(): ScreenRect | undefined

  /* ---- Pictures ---- */
  /** Paints a room of the atlas in a canvas, resized to the room. Lamps on unless told otherwise. */
  drawRoomPicture(canvas: HTMLCanvasElement, room: RoomType, isLit?: boolean): void
  /** Paints a character standing, facing left, in a canvas resized to the character. */
  drawFigurePicture(canvas: HTMLCanvasElement, figure: FigureName): void
  /** Paints any named part of the atlas (car, stairs...). Returns false when the name does not exist. */
  drawPartPicture(canvas: HTMLCanvasElement, part: string): boolean
}
