import { HALL_LEVEL_STEP, SHAFTS, roomSpec } from '../data/catalog.ts'
import type { BuildingView } from '../worker/protocol.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import type { Camera } from './camera.ts'
import { hash } from './hash.ts'
import type { PlacedRoom } from './placedRooms.ts'
import type { TowerProblem } from './problems.ts'
import type { PlanLayout, ScreenRect } from './viewApi.ts'

const COLORS = {
  ground: '#150d08', street: '#8a6a40', slab: '#2c1c12', shaft: '#0e0805', hall: '#d9bd84', service: '#33231a', dark: '#4a3425', problem: '#dc3a1c', rubble: '#5d5147', find: '#ffd66e',
  lit: ['#a87c44', '#b28649', '#bc904f', '#c69a54', '#d0a55f'],
}
const LIT_FROM = 0.5
/** A floor on the plan is separated from the next one by this share of its height. */
const GAP_SHARE = 0.15
/** Floors between two numbers. */
const NUMBER_STEP = 5

export interface PlanContent {
  view: BuildingView
  rooms: readonly PlacedRoom[]
  problems: readonly TowerProblem[]
}

/** The whole ground in a few pixels: what is lit, the shafts, the halls, the rubble and the problems. */
export function drawPlan(canvas: HTMLCanvasElement, { view, rooms, problems }: PlanContent): void {
  const { size, spans, shafts } = view
  const context = canvas.getContext('2d')!
  const cell = canvas.width / size.width
  const levels = size.floors + size.basements
  const step = canvas.height / levels
  const gap = Math.max(1, Math.round(step * GAP_SHARE))
  const fill = (color: string, x: number, width: number, topLevel: number, height: number, space = gap) => {
    const [left, top] = [Math.round(x * cell), Math.round((levels - 1 - topLevel) * step)]
    context.fillStyle = color
    context.fillRect(left, top, Math.max(1, Math.round((x + width) * cell) - left - (space ? 1 : 0)), Math.max(1, Math.round((levels - 1 - topLevel + height) * step) - top - space))
  }
  fill(COLORS.ground, 0, size.width, levels - 1, levels, 0)
  spans.forEach((onLevel, level) => onLevel.forEach(({ start, end }) => fill(COLORS.slab, start, end - start, level, 1)))
  for (const { id, type, cell: x, cells, level, levels: height, lamp } of rooms) {
    const { use } = roomSpec(type)
    const color = use === 'hall' ? COLORS.hall : use === 'service' ? COLORS.service : lamp > LIT_FROM ? COLORS.lit[hash(id, 2) % COLORS.lit.length] : COLORS.dark
    fill(color, x, cells, level + height - 1, height)
  }
  for (const { x, width, level, find } of view.heaps ?? []) fill(find ? COLORS.find : COLORS.rubble, x, width, level, 1)
  for (const { kind, x, bottom, top } of shafts) fill(COLORS.shaft, x, SHAFTS[kind].width, top, top - bottom + 1, 0)
  for (const { area } of problems) {
    fill(COLORS.problem, area.x / CELL_PX, area.width / CELL_PX, levels - 1 - area.y / LEVEL_PX, Math.ceil(area.height / LEVEL_PX))
  }
  const street = Math.round(size.floors * step)
  context.fillStyle = COLORS.street
  context.fillRect(0, street - 1, canvas.width, Math.max(1, Math.round(devicePixelRatio / 2)))
}

/** Where the interface puts the frame, the signs and the numbers over a plan of this size. */
export function layoutPlan(width: number, height: number, { view, problems }: Pick<PlanContent, 'view' | 'problems'>, camera: Camera): PlanLayout {
  const { size } = view
  const scaleX = width / (size.width * CELL_PX)
  const scaleY = height / ((size.floors + size.basements) * LEVEL_PX)
  const free = camera.freeArea
  const left = clamp((camera.x + free.x / camera.zoom) * scaleX, 0, width)
  const top = clamp((camera.y + free.y / camera.zoom) * scaleY, 0, height)
  const right = clamp((camera.x + (free.x + free.width) / camera.zoom) * scaleX, 0, width)
  const bottom = clamp((camera.y + (free.y + free.height) / camera.zoom) * scaleY, 0, height)
  const visible: ScreenRect = { x: left, y: top, width: right - left, height: bottom - top }

  const marks: PlanLayout['marks'] = []
  for (const { kind, area } of problems) {
    const [x, y] = [(area.x + area.width / 2) * scaleX, (area.y + area.height / 2) * scaleY]
    if (!marks.some((other) => other.kind === kind && Math.abs(other.y - y) < MARK_SPACING_PX && (width < height || Math.abs(other.x - x) < MARK_SPACING_PX))) marks.push({ kind, x, y })
  }
  const floors: PlanLayout['floors'] = []
  const lowest = -Math.floor(size.basements / NUMBER_STEP) * NUMBER_STEP
  for (let floor = lowest; floor < size.floors; floor += NUMBER_STEP) floors.push({ floor, y: (size.floors - floor - 0.5) * LEVEL_PX * scaleY, isHall: floor >= 0 && floor % HALL_LEVEL_STEP === 0 })
  return { visible, marks, floors }
}

/** Signs of the same kind closer than this would hide each other. */
const MARK_SPACING_PX = 18

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
