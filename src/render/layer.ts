import { Container, Particle, ParticleContainer, Texture, type TextureSource } from 'pixi.js'
import type { Picture } from './atlas/loadAtlas.ts'

const MOVING = { vertex: true, position: true, uvs: true, color: true, rotation: false }
const STILL = { vertex: false, position: false, uvs: false, color: false, rotation: false }

export const WHITE = 0xffffffff

/** The color of a particle, 0xAABBGGRR, from channels between 0 and 1. */
export const colorOf = (red: number, green: number, blue: number, alpha = 1) =>
  (((alpha * 255) << 24) | ((blue * 255) << 16) | ((green * 255) << 8) | (red * 255)) >>> 0

/** The color of a particle from 0xRRGGBB. */
export const colorFrom = (rgb: number, alpha = 1) =>
  (((alpha * 255) << 24) | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0

interface Batch {
  container: ParticleContainer
  shown: Particle[]
  /** Particles are kept and used again: nothing is created while the view moves. */
  pool: Particle[]
  count: number
}

/**
 * One plane of the scene, drawn with a single call per atlas page.
 * Between `clear` and `flush`, call `add` for everything on it. A still layer only costs something when it changes.
 */
export class Layer {
  readonly container = new Container()
  private readonly batches = new Map<TextureSource, Batch>()
  private readonly isStill: boolean

  constructor(isStill = false) {
    this.isStill = isStill
  }

  clear(): void {
    for (const batch of this.batches.values()) batch.count = 0
  }

  add(texture: Texture, x: number, y: number, color = WHITE, scaleX = 1, scaleY = 1): void {
    const batch = this.batches.get(texture.source) ?? this.createBatch(texture)
    const particle = (batch.pool[batch.count] ??= new Particle({ texture }))
    particle.texture = texture
    particle.x = x
    particle.y = y
    particle.color = color
    particle.scaleX = scaleX
    particle.scaleY = scaleY
    batch.shown[batch.count++] = particle
  }

  /** Draws a trimmed picture as if it filled its original box, whose corner is at x, y. */
  addPicture({ texture, offsetX, offsetY }: Picture, x: number, y: number, color = WHITE): void {
    this.add(texture, x + offsetX, y + offsetY, color)
  }

  /** Its mirror, in the same box of the given width. */
  addMirrored({ mirrored, offsetX, offsetY, width }: Picture, x: number, y: number, boxWidth: number, color = WHITE): void {
    this.add(mirrored, x + boxWidth - offsetX - width, y + offsetY, color)
  }

  addRectangle(x: number, y: number, width: number, height: number, color: number): void {
    this.add(Texture.WHITE, x, y, color, width / Texture.WHITE.width, height / Texture.WHITE.height)
  }

  flush(): void {
    for (const { container, shown, count } of this.batches.values()) {
      // Cutting the list at every frame is slow: what is left at its end stays there, transparent, until half of it is of no use.
      if (count < shown.length / 2) shown.length = count
      for (let index = count; index < shown.length; index++) shown[index].color = 0
      container.visible = count > 0
      container.update()
    }
  }

  private createBatch(texture: Texture): Batch {
    const container = new ParticleContainer({ texture, dynamicProperties: this.isStill ? STILL : MOVING })
    const batch = { container, shown: container.particleChildren as Particle[], pool: [], count: 0 }
    this.batches.set(texture.source, batch)
    this.container.addChild(container)
    return batch
  }
}
