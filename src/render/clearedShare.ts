import { nearestOutline } from '../sim/outlines.ts'
import type { BuildingView } from '../worker/protocol.ts'

/** From 0, a building full of rubble, to 1, all of it cleared: how far its face has come back to life. Always 1 where there has never been any. */
export const clearedShareAt = (view: BuildingView, x: number): number => (view.clearedPercent?.[nearestOutline(view, x)] ?? 100) / 100

/** Walls and roofs, painted for a building in full light, are this dull while nothing is cleared. */
const DULLEST = 0.62
export const wallBrightness = (view: BuildingView, x: number): number => DULLEST + (1 - DULLEST) * clearedShareAt(view, x)
