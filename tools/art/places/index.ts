import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PLACE_IDS } from '../../../src/data/places.ts'
import type { PaintedPlaces } from '../painted.ts'
import { PAINTERS } from './painters.ts'
import { packSheet, toPicture, type SheetFrames } from './sheet.ts'

const FRAMES_FILE = join(import.meta.dirname, '../../../src/render/places/frames.json')

/** One sheet of ink numbers per place. The game finds the pictures of a sheet with `frames.json`, written here at the same time. */
export function paintPlaces(): PaintedPlaces {
  const allFrames: Record<string, SheetFrames> = {}
  const painted: PaintedPlaces = {}
  for (const place of PLACE_IDS) {
    const { sheet, frames } = packSheet(place, PAINTERS[place])
    allFrames[place] = frames
    painted[`place.${place}`] = toPicture(sheet)
  }
  writeFileSync(FRAMES_FILE, `${JSON.stringify(allFrames)}\n`)
  return painted
}
