import { countOutlines, nearestOutline, wallsOf } from '../sim/outlines.ts'
import type { BuildingView } from '../worker/protocol.ts'
import { FIND_CELLS } from './atlas/parts.ts'
import { hash } from './hash.ts'

type Ground = Pick<BuildingView, 'size' | 'outlines' | 'spans' | 'heaps'>

/** A bare floor is painted by tiles of two cells: a bay with its window, which has a leaf in each cell. */
export const TILE_CELLS = 2

/** What is left of the rubble on the bare floors of a place. Worked out once for each view. */
interface BareFloors {
  /** By level, 1 on each cell under a heap: everywhere else the floor has been repaired. */
  ruined: readonly Uint8Array[]
  /** By level, 1 on each cell of a bay that a find takes up: its wall has no window. */
  blank: readonly Uint8Array[]
  /** By level then outline: heaps that are still there. */
  heapsLeft: readonly Uint16Array[]
}

const known = new WeakMap<object, BareFloors>()

export function bareFloorsOf(view: Ground): BareFloors {
  const found = known.get(view)
  if (found) return found
  const perLevel = <T>(create: () => T) => view.spans.map(create)
  const floors = {
    ruined: perLevel(() => new Uint8Array(view.size.width)),
    blank: perLevel(() => new Uint8Array(view.size.width)),
    heapsLeft: perLevel(() => new Uint16Array(countOutlines(view))),
  }
  for (const { x, level, width, find } of view.heaps ?? []) {
    if (find) {
      const left = findLeft(x, width)
      const [from, to] = [Math.floor(left / TILE_CELLS) * TILE_CELLS, Math.ceil((left + FIND_CELLS) / TILE_CELLS) * TILE_CELLS]
      const walls = wallsOf(view, nearestOutline(view, x))
      floors.blank[level].fill(1, Math.max(walls.x, from), Math.min(walls.x + walls.width, to))
    } else {
      floors.ruined[level].fill(1, x, x + width)
      floors.heapsLeft[level][nearestOutline(view, x)]++
    }
  }
  known.set(view, floors)
  return floors
}

/** The first cell of the picture of a find, in the middle of its own: half a cell is possible. */
export const findLeft = (x: number, width: number): number => x + (width - FIND_CELLS) / 2

/** Is there nothing left to clear on this floor of its building? */
export const isCleared = (view: Ground, x: number, level: number): boolean => bareFloorsOf(view).heapsLeft[level]?.[nearestOutline(view, x)] === 0

/** One window in so many is lit in the evening. Fewer on the bare floors: rooms must stand out. */
export const LIT_ONE_IN = { front: 2, bare: 3 }
/** The window of this cell and of the other one of its tile. */
export const isTileLit = (cell: number, level: number): boolean => hash(Math.floor(cell / TILE_CELLS), level) % LIT_ONE_IN.bare === 0
