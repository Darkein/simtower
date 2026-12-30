import { planLevels } from '../render/plan.ts'
import type { BuildingView } from '../worker/protocol.ts'

/** In CSS pixels. Floors are a little higher than their real shape: they are pressed with a finger. */
const WIDE = { cell: 1.5, level: 4, touchedLevel: 5 }

/** Of the plan of a wide ground, in a screen that leaves it so much room. */
export const widePlanSize = (view: BuildingView, room: number, isTouched: boolean) => ({
  width: Math.floor(Math.min(room, view.size.width * WIDE.cell)), height: planLevels(view) * (isTouched ? WIDE.touchedLevel : WIDE.level),
})
