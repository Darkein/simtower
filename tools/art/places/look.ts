/**
 * Looks at a place without a browser: one picture per view, with midday, dawn, dusk and night side by side.
 * Usage: node tools/art/places/look.ts <folder> <place> [zoom:floor:sideways:weather:season ...] (an empty floor is the normal view of the ground)
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { PLACES, type PlaceId } from '../../../src/data/places.ts'
import { InkColors, type Weather } from '../../../src/render/places/light.ts'
import { SCENES } from '../../../src/render/places/scenes.ts'
import type { Moment } from '../../../src/render/places/scenery.ts'
import { Viewpoint } from '../../../src/render/places/viewpoint.ts'
import type { Season } from '../../../src/sim/weather.ts'
import { at } from '../../../src/sim/time.ts'
import { Pixels } from '../engine.ts'
import { encodePng } from '../png.ts'
import { PictureBrush } from './pictureBrush.ts'
import { PAINTERS } from './painters.ts'
import { packSheet, toPicture } from './sheet.ts'

const [folder, placeName, ...views] = process.argv.slice(2)
const place = placeName as PlaceId
const [width, height] = [1200, 800]
const GROUND_FROM_BOTTOM = 200
const HOURS = [at(12, 30), at(6, 30), at(19, 45), at(22, 30)]

mkdirSync(folder, { recursive: true })
const { sheet, frames } = packSheet(place, PAINTERS[place])
writeFileSync(`${folder}/${place}-sheet.png`, encodePng(toPicture(sheet)))
console.log(place, `sheet ${sheet.width} × ${sheet.height}`)
const { floors, basements, width: cells } = PLACES[place]
for (const [index, view] of (views.length > 0 ? views : ['1']).entries()) {
  const [zoomText, floor = '', sideways = '0', weather = '', season = 'high'] = view.split(':')
  const zoom = Number(zoomText)
  const camera = {
    x: (cells * 32 - width / zoom) / 2 + Number(sideways), zoom,
    y: floor === '' ? floors * 64 - (height - GROUND_FROM_BOTTOM) / zoom : (floors - Number(floor)) * 64 - height / zoom / 2,
  }
  const mosaic = new Pixels(width * 2, height * 2)
  HOURS.forEach((tick, hour) => {
    const colors = new InkColors(place)
    const kind = (weather === '' || weather === 'clear' ? undefined : weather) as Weather
    colors.update({ tick, glintTurns: 0.2, season: season as Season, weather: kind && { kind, amount: 1 } })
    const brush = new PictureBrush(width, height, sheet, frames, colors.bytes)
    const moment: Moment = {
      view: new Viewpoint(camera, { width: cells, floors, basements }, width, height, GROUND_FROM_BOTTOM), tick, motion: 40_000, calmMotion: 40_000, season: season as Season, standing: [], groundLevel: basements,
    }
    SCENES[place].drawBackdrop(brush, moment)
    SCENES[place].drawStreet(brush, moment)
    for (let row = 0; row < height; row++) {
      const start = row * width * 4
      mosaic.data.set(brush.pixels.data.subarray(start, start + width * 4), ((row + Math.floor(hour / 2) * height) * width * 2 + (hour % 2) * width) * 4)
    }
  })
  writeFileSync(`${folder}/${place}-${index}.png`, encodePng(mosaic))
}
