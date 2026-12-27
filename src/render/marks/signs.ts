import { Texture } from 'pixi.js'
import type { ProblemKind } from '../viewApi.ts'

/** The signs of the interface kit, 28 units wide with 3 units around for the ivory line. */
const OUTLINES: Record<ProblemKind | 'average' | 'repair', string> = {
  breakdown: 'M14 1.5 27.5 26H.5z',
  wait: 'M1.5 14a12.5 12.5 0 1 0 25 0a12.5 12.5 0 1 0-25 0z',
  staff: 'M14 .5 26.5 7.5v13L14 27.5 1.5 20.5v-13z',
  noise: 'M14 .5 27.5 14 14 27.5 .5 14z',
  dirt: 'M2.5 2.5h23v23h-23z',
  repair: 'M6 1.5h16q4.5 0 4.5 4.5v16q0 4.5-4.5 4.5h-16q-4.5 0-4.5-4.5v-16q0-4.5 4.5-4.5z',
  average: 'M5 3h18q2 0 2 2v18q0 2-2 2h-18q-2 0-2-2v-18q0-2 2-2z',
}
const DRAWINGS: Record<ProblemKind | 'repair', string> = {
  breakdown: 'M15.5 8.5 8.5 18h4.5L11.5 24l7.5-9h-4.5l3-6.5z',
  wait: 'M12.6 6.5h2.8v6.7l4.6 2.7-1.4 2.4-6-3.5z',
  staff: 'M14 5.5a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM6.5 21.5c.4-4.4 3.2-6.5 7.5-6.5s7.1 2.1 7.5 6.5z',
  noise: 'M6.5 11.5h3l5-4v13l-5-4h-3zM16.5 10.5h2v7h-2zM20 8.5h2v11h-2z',
  dirt: 'M19.5 5 22 7l-5 6 2 2-3 8L6 18l7-5.5 1.5.5z',
  /** The wrench of the tickets. */
  repair: 'M23 9.5a5.5 5.5 0 0 1-7.6 5.1L8.6 21.4a2.2 2.2 0 0 1-3.1-3.1l6.8-6.8a5.5 5.5 0 0 1 7.1-7L16 7.9l.6 2.6 2.6.6 3.4-3.4q.4.9.4 1.8z',
}
const BOX = 34
/** Large enough to stay sharp on a dense screen. */
const TEXTURE_SCALE = 4
export const SIGN_COLORS = { alert: '#dc3a1c', line: '#fff0d6', ink: '#fff5e4', outline: '#150c07', average: '#d9a24a', repair: '#4e2439', lamp: '#f2c67c' }

export type SignName = ProblemKind | 'bad' | 'average' | 'repair'

const textures = new Map<SignName, Texture>()

/** Red with an ivory line, one shape per kind of problem; plum for a repair; "bad" and "average" are the levels of the views. */
export function signTexture(name: SignName): Texture {
  const known = textures.get(name)
  if (known) return known
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = BOX * TEXTURE_SCALE
  const context = canvas.getContext('2d')!
  context.scale(TEXTURE_SCALE, TEXTURE_SCALE)
  context.translate(3, 3)
  context.lineJoin = 'round'
  const outline = new Path2D(OUTLINES[name === 'bad' ? 'noise' : name])
  const stroke = (color: string, width: number) => {
    context.strokeStyle = color
    context.lineWidth = width
    context.stroke(outline)
  }
  if (name === 'average') {
    stroke(SIGN_COLORS.outline, 2)
    context.fillStyle = SIGN_COLORS.average
    context.fill(outline)
    write(context, '~', SIGN_COLORS.outline)
  } else {
    stroke(SIGN_COLORS.outline, 5)
    stroke(SIGN_COLORS.line, 3)
    context.fillStyle = name === 'repair' ? SIGN_COLORS.repair : SIGN_COLORS.alert
    context.fill(outline)
    context.fillStyle = SIGN_COLORS.ink
    if (name === 'bad') {
      context.fill(new Path2D('M12.300 6h3.400l-.700 9.500h-2zM12.300 17.500h3.400v3.400h-3.400z'))
    } else context.fill(new Path2D(DRAWINGS[name]))
  }
  const texture = Texture.from(canvas)
  Object.assign(texture.source, { scaleMode: 'linear', autoGenerateMipmaps: true })
  textures.set(name, texture)
  return texture
}

function write(context: CanvasRenderingContext2D, text: string, color: string): void {
  context.fillStyle = color
  context.font = '800 20px system-ui, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, 14, 14.5)
}
