import { Buffer, BufferImageSource, BufferUsage, Geometry, GlProgram, Mesh, Shader, type TextureSource } from 'pixi.js'
import type { Brush, Haze } from './brush.ts'
import { MAX_INKS, inkNumbers } from './inks.ts'
import type { PlaceId } from '../../data/places.ts'
import frames from './frames.json'

const VERTEX = `#version 300 es
in vec2 aPosition;
in vec2 aTexel;
in vec4 aBounds;
in vec2 aHaze;
out vec2 vTexel;
out float vHaze;
flat out vec4 vBounds;
flat out float vHazeInk;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main() {
  vTexel = aTexel;
  vBounds = aBounds;
  vHaze = aHaze.x;
  vHazeInk = aHaze.y;
  mat3 matrix = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((matrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`

/** Reads the number of an ink in the sheet, then its present colour. When a picture is reduced, each point averages the pixels it covers. */
const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vTexel;
in float vHaze;
flat in vec4 vBounds;
flat in float vHazeInk;
uniform sampler2D uSheet;
uniform sampler2D uInks;
out vec4 finalColor;

vec4 colorAt(vec2 texel) {
  ivec2 pixel = ivec2(clamp(floor(texel), vBounds.xy, vBounds.zw));
  int ink = int(texelFetch(uSheet, pixel, 0).r * 255.0 + 0.5);
  vec4 color = texelFetch(uInks, ivec2(ink, 0), 0);
  return vec4(color.rgb * color.a, color.a);
}

void main() {
  vec2 covered = fwidth(vTexel);
  vec4 color = vec4(0.0);
  if (max(covered.x, covered.y) > 1.2) {
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) color += colorAt(vTexel + vec2(x, y) * covered / 3.0);
    color /= 9.0;
  } else {
    color = colorAt(vTexel);
  }
  float haze = floor(vHaze * 12.0) / 12.0;
  vec3 hazeColor = texelFetch(uInks, ivec2(int(vHazeInk + 0.5), 0), 0).rgb;
  finalColor = vec4(mix(color.rgb, hazeColor * color.a, haze), color.a);
}`

/**
 * Two pieces that touch work out their common edge in different ways. When it falls on half a device pixel, which the clean zooms make
 * frequent, an error in the last digit would round it up for one and down for the other: a line of the background would show between them.
 */
const ROUNDING_MARGIN = 1e-3

const FLOATS_PER_VERTEX = 10
const FLOATS_PER_QUAD = FLOATS_PER_VERTEX * 4
const BYTES = Float32Array.BYTES_PER_ELEMENT

/** The nearest device pixel, in screen pixels. */
export const snapEdge = (value: number, density: number): number => Math.round(value * density + ROUNDING_MARGIN) / density

export type SheetFrames = Record<string, number[]>
const FRAMES = frames as unknown as Record<PlaceId, SheetFrames>

/** The colours of the inks at this moment, on the graphics card: every mesh of a place shares them. */
export class InkTexture {
  readonly source: BufferImageSource

  constructor(bytes: Uint8Array) {
    this.source = new BufferImageSource({
      resource: bytes, width: MAX_INKS + 1, height: 1, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha', scaleMode: 'nearest',
    })
  }
}

export interface Sheet {
  place: PlaceId
  source: TextureSource
  /** Where the first pixel of the sheet is in the page. */
  x: number
  y: number
}

/** One plane of the outside, drawn in a single call: call `start`, then the brush, then `finish`. */
export class QuadMesh implements Brush {
  readonly mesh: Mesh<Geometry, Shader>
  private readonly vertices: Float32Array
  private readonly buffer: Buffer
  private readonly capacity: number
  private readonly shader: Shader
  private count = 0
  private drawnCount = 0
  private sheet: Sheet
  private frames: SheetFrames
  private inks: Map<string, number>
  private width = 0
  private height = 0
  private density = 1

  constructor(capacity: number, sheet: Sheet, colors: InkTexture) {
    this.capacity = capacity
    this.sheet = sheet
    this.frames = FRAMES[sheet.place]
    this.inks = inkNumbers(sheet.place)
    this.vertices = new Float32Array(capacity * FLOATS_PER_QUAD)
    const indices = new Uint16Array(capacity * 6)
    for (let quad = 0; quad < capacity; quad++) indices.set([0, 1, 2, 0, 2, 3].map((corner) => quad * 4 + corner), quad * 6)
    this.buffer = new Buffer({ data: this.vertices, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST })
    const stride = FLOATS_PER_VERTEX * BYTES
    const geometry = new Geometry({
      attributes: {
        aPosition: { buffer: this.buffer, format: 'float32x2', stride, offset: 0 },
        aTexel: { buffer: this.buffer, format: 'float32x2', stride, offset: 2 * BYTES },
        aBounds: { buffer: this.buffer, format: 'float32x4', stride, offset: 4 * BYTES },
        aHaze: { buffer: this.buffer, format: 'float32x2', stride, offset: 8 * BYTES },
      },
      indexBuffer: indices,
    })
    this.shader = new Shader({
      glProgram: GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT, name: 'places' }),
      resources: { uSheet: sheet.source, uInks: colors.source },
    })
    this.mesh = new Mesh({ geometry, shader: this.shader })
  }

  useSheet(sheet: Sheet): void {
    this.sheet = sheet
    this.frames = FRAMES[sheet.place]
    this.inks = inkNumbers(sheet.place)
    this.shader.resources.uSheet = sheet.source
  }

  /** `density`: device pixels per screen pixel. */
  start(width: number, height: number, density: number): void {
    this.width = width
    this.height = height
    this.density = density
    this.count = 0
  }

  finish(): void {
    const used = Math.max(this.count, this.drawnCount)
    this.vertices.fill(0, this.count * FLOATS_PER_QUAD, used * FLOATS_PER_QUAD)
    // Pixi takes a size of 0 for the whole buffer.
    if (used > 0) this.buffer.update(used * FLOATS_PER_QUAD * BYTES)
    this.mesh.visible = this.count > 0
    this.drawnCount = this.count
  }

  sizeOf(name: string): { width: number; height: number } {
    const [, , width, height] = this.frames[name]
    return { width, height }
  }

  picture(name: string, x: number, y: number, scale: number, options?: { isFlipped?: boolean; haze?: Haze }): void {
    const [left, top, width, height] = this.frames[name]
    const haze = options?.haze
    this.add(x, y, x + width * scale, y + height * scale, this.sheet.x + left, this.sheet.y + top, width, height, options?.isFlipped ?? false,
      haze ? this.inks.get(haze.ink)! : 0, haze?.top ?? 0, haze?.bottom ?? 0)
  }

  fill(ink: string, x: number, y: number, width: number, height: number): void {
    const [left, top] = this.frames.swatches
    this.add(x, y, x + width, y + height, this.sheet.x + left + this.inks.get(ink)!, this.sheet.y + top, 1, 1, false, 0, 0, 0)
  }

  private add(
    left: number, top: number, right: number, bottom: number, texelX: number, texelY: number, texels: number, rows: number,
    isFlipped: boolean, hazeInk: number, hazeTop: number, hazeBottom: number,
  ): void {
    if (right <= 0 || bottom <= 0 || left >= this.width || top >= this.height || this.count === this.capacity) return
    const { density, vertices } = this
    const startX = snapEdge(left, density)
    const startY = snapEdge(top, density)
    const endX = snapEdge(right, density)
    const endY = snapEdge(bottom, density)
    if (endX <= startX || endY <= startY) return
    const [from, to] = isFlipped ? [texelX + texels, texelX] : [texelX, texelX + texels]
    let index = this.count++ * FLOATS_PER_QUAD
    for (let corner = 0; corner < 4; corner++) {
      const isRight = corner === 1 || corner === 2
      const isLow = corner > 1
      vertices[index++] = isRight ? endX : startX
      vertices[index++] = isLow ? endY : startY
      vertices[index++] = isRight ? to : from
      vertices[index++] = isLow ? texelY + rows : texelY
      vertices[index++] = texelX
      vertices[index++] = texelY
      vertices[index++] = texelX + texels - 1
      vertices[index++] = texelY + rows - 1
      vertices[index++] = isLow ? hazeBottom : hazeTop
      vertices[index++] = hazeInk
    }
  }
}
