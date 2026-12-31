/**
 * Paints the pictures of the title screen, one per place, 284 × 400, in plain colours.
 * Usage: node tools/art/places/titles.ts <folder>, which receives place-city.png, place-sea.png, place-mountain.png, place-desert.png and place-oldTown.png.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PLACES, PLACE_IDS, type PlaceId } from '../../../src/data/places.ts'
import { InkColors } from '../../../src/render/places/light.ts'
import { Viewpoint } from '../../../src/render/places/viewpoint.ts'
import { encodePng } from '../png.ts'
import { PAINTERS } from './painters.ts'
import { PictureBrush } from './pictureBrush.ts'
import { packSheet } from './sheet.ts'
import { CITY } from './titles/city.ts'
import { DESERT } from './titles/desert.ts'
import { GROUND, HEIGHT, WIDTH, type TitlePicture } from './titles/kit.ts'
import { MOUNTAIN } from './titles/mountain.ts'
import { OLD_TOWN } from './titles/oldTown.ts'
import { SEA } from './titles/sea.ts'

const PICTURES: Record<PlaceId, TitlePicture> = { city: CITY, sea: SEA, mountain: MOUNTAIN, desert: DESERT, oldTown: OLD_TOWN }

const folder = process.argv[2]
if (!folder) throw new Error('Usage: node tools/art/places/titles.ts <folder>')
mkdirSync(folder, { recursive: true })
for (const place of PLACE_IDS) {
  const title = PICTURES[place]
  const { sheet, frames } = packSheet(place, (picture) => ({ ...PAINTERS[place](picture), ...title.extras?.(picture) }))
  const colors = new InkColors(place)
  const lightAt = (tick: number) => colors.update({ tick, glintTurns: 0.1, season: undefined, weather: undefined })
  lightAt(title.tick)
  const brush = new PictureBrush(WIDTH, HEIGHT, sheet, frames, colors.bytes)
  const size = PLACES[place]
  const view = new Viewpoint({ x: size.width * 16 - WIDTH / 2, y: size.floors * 64 - GROUND, zoom: 1 }, size, WIDTH, HEIGHT, HEIGHT - GROUND)
  title.drawBehind(brush, { view, tick: title.tick, motion: 0, calmMotion: 0, season: undefined, standing: [], groundLevel: size.basements })
  title.drawBuildings(brush)
  lightAt(title.frontTick ?? title.tick)
  title.drawFront(brush)
  writeFileSync(join(folder, `place-${place}.png`), encodePng(brush.pixels))
}
