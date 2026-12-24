/** Fog in front of a picture, from its top to its bottom, 0 to 1. `ink` is its colour. */
export interface Haze {
  ink: string
  top: number
  bottom: number
}

/** Draws pictures of a sheet on the screen, in the order of the calls. Positions and sizes are screen pixels. */
export interface Brush {
  /** `scale` is the number of screen pixels per art pixel. */
  picture(name: string, x: number, y: number, scale: number, options?: { isFlipped?: boolean; haze?: Haze }): void
  fill(ink: string, x: number, y: number, width: number, height: number): void
  sizeOf(name: string): { width: number; height: number }
}
