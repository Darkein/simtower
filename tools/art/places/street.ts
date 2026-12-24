import { random } from '../engine.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'

/** Vehicles drive to the right. Their wheels touch the bottom of the picture. */

function wheel(p: InkPixels, x: number, radius: number): void {
  const y = p.height - radius
  p.ellipse(x, y, radius, radius, 'tyre').ellipse(x, y, radius - 3, radius - 3, 'chromeDark').ellipse(x, y, radius - 4.5, radius - 4.5, 'chrome')
  p.dot(x - 1, y - 1, 'chromeLight')
}

/** Dark opening of the body above a wheel. */
function arch(p: InkPixels, x: number, radius: number): void {
  p.ellipse(x, p.height - radius, radius + 2, radius + 2, 'tyreDark')
}

const driver = (p: InkPixels, x: number, y: number) => p.rect(x + 1, y, 4, 5, 'tyreDark').rect(x - 1, y + 5, 8, 6, 'tyreDark')

export function sedan(picture: NewPicture, body: string, isTaxi = false): InkPixels {
  const p = picture(104, isTaxi ? 38 : 34)
  const top = p.height - 34
  const y = (value: number) => top + value
  p.polygon([[25, y(13)], [37, y(1)], [66, y(1)], [82, y(13)]], body)
  p.polygon([[29, y(13)], [38, y(4)], [50, y(4)], [50, y(13)]], 'carGlass').polygon([[53, y(13)], [53, y(4)], [65, y(4)], [77, y(13)]], 'carGlass')
  p.line(33, y(11), 39, y(5), 'carGlassLight').line(35, y(11), 41, y(5), 'carGlassLight').line(68, y(11), 63, y(5), 'carGlassLight')
  driver(p, 57, y(5))
  p.rect(37, y(1), 29, 1, `${body}Light`)
  p.polygon([[3, y(14)], [24, y(12)], [83, y(12)], [101, y(16)], [103, y(26)], [101, y(28)], [2, y(28)], [1, y(18)]], body)
  p.rect(5, y(14), 95, 2, `${body}Light`).rect(2, y(23), 100, 5, `${body}Dark`).rect(3, y(21), 98, 1, 'chromeDark')
  p.rect(51, y(14), 1, 12, `${body}Dark`).rect(28, y(14), 1, 11, `${body}Dark`).rect(76, y(15), 1, 10, `${body}Dark`)
  p.rect(44, y(17), 5, 1, 'chrome').rect(68, y(17), 5, 1, 'chrome')
  p.rect(98, y(17), 4, 4, 'headlight').rect(1, y(17), 3, 4, 'taillight').rect(99, y(25), 5, 2, 'chrome').rect(0, y(25), 4, 2, 'chrome')
  for (const x of [21, 82]) arch(p, x, 8)
  for (const x of [21, 82]) wheel(p, x, 8)
  if (isTaxi) p.rect(46, 0, 13, 5, 'tyreDark').rect(47, 1, 11, 3, 'headlight')
  return p
}

/** Boxy car with a rack, for the snow or the beach. */
export function wagon(picture: NewPicture, body: string, load?: string): InkPixels {
  const p = picture(100, 44)
  if (load) p.rect(22, 0, 54, 2, load).rect(18, 1, 60, 2, `${load}Dark`).rect(30, 3, 2, 3, 'tyre').rect(62, 3, 2, 3, 'tyre')
  p.rect(17, 5, 58, 1, 'tyre').polygon([[12, 22], [15, 7], [72, 7], [83, 22]], body).rect(16, 7, 55, 1, `${body}Light`)
  p.polygon([[16, 21], [18, 10], [32, 10], [32, 21]], 'carGlass').rect(35, 10, 17, 11, 'carGlass').polygon([[55, 21], [55, 10], [70, 10], [78, 21]], 'carGlass')
  p.line(20, 19, 27, 11, 'carGlassLight').line(38, 19, 45, 11, 'carGlassLight').line(40, 19, 47, 11, 'carGlassLight')
  driver(p, 60, 11)
  p.polygon([[5, 23], [12, 21], [84, 21], [96, 24], [98, 36], [96, 38], [4, 38], [4, 25]], body)
  p.rect(6, 22, 88, 2, `${body}Light`).rect(4, 33, 94, 5, `${body}Dark`).rect(33, 23, 1, 12, `${body}Dark`).rect(53, 23, 1, 12, `${body}Dark`).rect(78, 24, 1, 9, `${body}Dark`)
  p.rect(46, 26, 5, 1, 'chrome').rect(70, 26, 5, 1, 'chrome').rect(93, 26, 4, 4, 'headlight').rect(4, 25, 3, 5, 'taillight').rect(94, 34, 6, 3, 'chrome').rect(0, 34, 5, 3, 'chrome')
  p.rect(0, 22, 4, 12, 'tyre').rect(1, 24, 2, 8, 'chromeDark')
  for (const x of [22, 79]) arch(p, x, 9)
  for (const x of [22, 79]) wheel(p, x, 9)
  return p
}

export function van(picture: NewPicture, body: string): InkPixels {
  const p = picture(122, 52)
  p.polygon([[2, 4], [5, 1], [88, 1], [92, 4], [106, 22], [118, 26], [120, 42], [118, 45], [2, 45]], body)
  p.rect(5, 1, 83, 1, `${body}Light`).rect(3, 26, 86, 1, `${body}Light`).rect(2, 39, 117, 6, `${body}Dark`)
  p.polygon([[80, 22], [80, 6], [90, 6], [102, 22]], 'carGlass').line(84, 20, 90, 8, 'carGlassLight').line(86, 20, 92, 9, 'carGlassLight')
  driver(p, 86, 12)
  p.rect(77, 4, 1, 38, `${body}Dark`).rect(40, 4, 1, 36, `${body}Dark`).rect(10, 24, 60, 1, `${body}Dark`).rect(70, 25, 5, 1, 'chrome')
  p.rect(12, 9, 24, 3, `${body}Dark`).rect(12, 14, 16, 2, `${body}Dark`)
  p.rect(114, 28, 5, 5, 'headlight').rect(2, 26, 3, 8, 'taillight').rect(114, 40, 8, 3, 'chrome').rect(0, 40, 5, 3, 'chrome')
  for (const x of [24, 98]) arch(p, x, 9)
  for (const x of [24, 98]) wheel(p, x, 9)
  return p
}

/** `isOpen`: benches in the open air under an awning, for the seaside. */
export function bus(picture: NewPicture, body: string, roof: string, isOpen = false): InkPixels {
  const p = picture(196, 62)
  const passengers = random(77)
  p.rect(3, 1, 188, 53, body).rect(2, 3, 190, 49, body).rect(4, 0, 184, 4, roof).rect(4, 0, 184, 1, `${roof}Light`)
  for (let x = 9; x < 164; x += 26) {
    if (isOpen) {
      p.rect(x, 7, 23, 22, 'shopWarm').rect(x, 24, 23, 6, `${body}Dark`)
    } else {
      p.rect(x, 9, 23, 20, 'carGlass').rect(x + 1, 10, 21, 18, 'shopWarm').rect(x + 1, 10, 21, 3, 'shopLight')
    }
    for (const seat of [3, 13]) if (passengers() < 0.62) p.rect(x + seat + 1, 17, 5, 5, 'tyreDark').rect(x + seat - 1, 22, 9, 7, 'tyreDark')
  }
  p.rect(168, 8, 21, 40, 'carGlass').rect(178, 8, 2, 40, `${body}Dark`).rect(169, 9, 8, 2, 'shopLight').line(182, 28, 187, 14, 'carGlassLight')
  p.rect(2, 31, 164, 1, `${body}Light`).rect(2, 34, 164, 4, `${roof}`).rect(2, 47, 190, 7, `${body}Dark`).rect(2, 45, 190, 1, `${body}Dark`)
  p.rect(187, 38, 5, 6, 'headlight').rect(2, 36, 3, 9, 'taillight').rect(186, 49, 9, 3, 'chrome').rect(0, 49, 6, 3, 'chrome')
  p.rect(146, 5, 18, 3, 'tyreDark').rect(148, 6, 14, 1, 'headlight')
  for (const x of [36, 150]) arch(p, x, 10)
  for (const x of [36, 150]) wheel(p, x, 10)
  return p
}

export function scooter(picture: NewPicture, body: string, coat: string): InkPixels {
  const p = picture(46, 44)
  p.rect(12, 27, 20, 3, 'tyre').polygon([[4, 28], [18, 26], [20, 36], [6, 37]], body).polygon([[31, 18], [35, 18], [40, 35], [34, 36]], body)
  p.rect(5, 28, 14, 1, `${body}Light`).rect(18, 35, 18, 3, `${body}Dark`).rect(30, 17, 6, 2, 'tyre').rect(37, 20, 3, 4, 'headlight').rect(3, 29, 2, 3, 'taillight')
  p.polygon([[13, 27], [14, 13], [23, 11], [26, 18], [24, 28]], coat).polygon([[21, 13], [32, 18], [31, 20], [20, 17]], `${coat}Dark`).rect(14, 13, 2, 13, `${coat}Dark`)
  p.polygon([[17, 26], [27, 25], [30, 35], [26, 36], [23, 30], [17, 30]], 'tyreLight').ellipse(20.5, 6, 5.5, 6, 'chrome').rect(20, 4, 6, 4, 'carGlass').rect(17, 1, 5, 1, 'chromeLight')
  for (const x of [10, 37]) wheel(p, x, 6)
  return p
}

/** Light in front of a vehicle, laid on the picture: its left edge touches the headlight. */
export function beam(picture: NewPicture): InkPixels {
  return picture(74, 20).polygon([[0, 6], [74, 0], [74, 20], [0, 10]], 'beamFar').polygon([[0, 6], [40, 4], [40, 17], [0, 10]], 'beam')
}

/** Rings of light around a lamp, drawn one over the other. */
export function halos(picture: NewPicture): Pictures {
  return Object.fromEntries([[22, 'halo1'], [13, 'halo2'], [7, 'halo3']].map(([radius, ink], index) => {
    const size = Number(radius) * 2 + 1
    return [`halo/${index}`, picture(size, size).ellipse(size / 2, size / 2, Number(radius), Number(radius), String(ink))]
  }))
}

/** A crown of leaves: clumps from the back to the front, each lit from above and dark underneath. */
export function crown(p: InkPixels, centerX: number, centerY: number, radius: number, ink: string, seed: number): void {
  const next = random(seed)
  const ragged = (x: number, y: number, radiusX: number, radiusY: number, color: string) => {
    for (let row = -Math.ceil(radiusY); row <= radiusY; row++) {
      const half = radiusX * Math.sqrt(Math.max(0, 1 - (row / radiusY) ** 2))
      const left = Math.round(x - half - next() * 2.4)
      p.rect(left, Math.round(y + row), Math.round(x + half + next() * 2.4) - left, 1, color)
    }
  }
  const clumps = Array.from({ length: Math.round(9 + radius * 0.5) }, (_, index) => {
    const angle = index * 2.4 + next() * 0.7
    const distance = radius * 0.74 * Math.sqrt((index + 0.4) / (9 + radius * 0.5))
    return { x: centerX + Math.cos(angle) * distance, y: centerY + Math.sin(angle) * distance * 0.92, size: radius * (0.24 + next() * 0.13) }
  }).sort((a, b) => a.y - b.y)
  ragged(centerX, centerY + radius * 0.16, radius * 0.78, radius * 0.66, `${ink}Dark`)
  for (const { x, y, size } of clumps) {
    ragged(x, y + size * 0.28, size, size * 0.72, `${ink}Dark`)
    ragged(x, y, size * 0.94, size * 0.62, ink)
    if (y < centerY + radius * 0.35) ragged(x - size * 0.16, y - size * 0.3, size * 0.58, size * 0.26, `${ink}Light`)
  }
}
