import { random } from '../engine.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'

const SUN_RADIUS = 21
const MOON_RADIUS = 19
/** Rings of light around the sun and the moon: drawn one over the other, they add up. */
const GLOW_RADII = [30, 44, 66]

/** A hair narrower than its radius: the middle row would otherwise be one pixel longer, on the right only. */
function disc(picture: NewPicture, radius: number, ink: string): InkPixels {
  return picture(radius * 2 + 1, radius * 2 + 1).ellipse(radius + 0.5, radius + 0.5, radius - 0.01, radius, ink)
}

function moon(picture: NewPicture): InkPixels {
  const p = disc(picture, MOON_RADIUS, 'moon')
  for (const [x, y, radiusX, radiusY] of [[13, 12, 6, 4], [24, 15, 4, 5], [17, 24, 7, 4], [28, 26, 3, 2], [9, 20, 2, 3]]) p.ellipse(x, y, radiusX, radiusY, 'moonDark')
  return p.dot(14, 11, 'moon').dot(18, 24, 'moon').dot(24, 17, 'moon')
}

/** A flat-bottomed cloud: heaps in the light above, shade below, a few loose strips under it. */
function cloud(picture: NewPicture, width: number, height: number, seed: number): InkPixels {
  const p = picture(width, height)
  const next = random(seed)
  const floor = Math.round(height * 0.74)
  const count = Math.round(width / 13)
  const heaps = Array.from({ length: count }, (_, index) => {
    const position = (index + 0.5) / count
    const rise = Math.sin(position * Math.PI) ** 0.8 * (0.5 + next() * 0.5)
    return { x: width * (0.09 + position * 0.82), radius: 6 + rise * height * 0.26, up: rise * height * 0.36 }
  })
  const paintHeaps = (ink: string, shift: number, sink: number, share: number) => {
    for (const { x, radius, up } of heaps) {
      for (let y = Math.max(0, Math.round(floor - up - radius + sink)); y < floor; y++) {
        const above = Math.max(0, floor - up + sink - y)
        const half = Math.round((above < radius ? Math.sqrt(radius * radius - above * above) : 0) * share)
        p.rect(x - half + shift, y, half * 2, 1, ink)
      }
    }
  }
  paintHeaps('cloudTop', 0, 0, 1)
  paintHeaps('cloud', 2, 4, 0.9)
  paintHeaps('cloudShade', 5, height * 0.17, 0.8)
  p.rect(width * 0.08, floor - 2, width * 0.84, 2, 'cloudDeep')
  for (let strip = 0; strip < 4; strip++) {
    const length = width * (0.2 + next() * 0.3)
    p.rect(width * 0.1 + next() * (width * 0.8 - length), floor + 2 + strip * 3, length, 1, strip < 2 ? 'cloudDeep' : 'cloudShade')
  }
  return p
}

function stratus(picture: NewPicture, width: number, seed: number): InkPixels {
  const p = picture(width, 14)
  const next = random(seed)
  for (let row = 0; row < 6; row++) {
    const length = width * (0.3 + next() * 0.55) * (1 - Math.abs(row - 2.5) * 0.16)
    p.rect(next() * (width - length), row * 2, length, 2, ['cloudTop', 'cloudTop', 'cloud', 'cloud', 'cloudShade', 'cloudDeep'][row])
  }
  return p
}

export function paintHeavens(picture: NewPicture): Pictures {
  const pictures: Pictures = {
    sun: disc(picture, SUN_RADIUS, 'sun'),
    moon: moon(picture),
    'cloud/0': cloud(picture, 210, 58, 11),
    'cloud/1': cloud(picture, 150, 40, 24),
    'cloud/2': cloud(picture, 280, 76, 37),
    'cloud/3': stratus(picture, 240, 41),
    'cloud/4': stratus(picture, 170, 52),
  }
  GLOW_RADII.forEach((radius, index) => {
    pictures[`sunGlow/${index}`] = disc(picture, radius, 'sunGlow')
    pictures[`moonGlow/${index}`] = disc(picture, radius, 'moonGlow')
  })
  return pictures
}
