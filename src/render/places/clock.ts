/** The speed of the outside reaches the one of the game in less than half a second. */
const SPEED_EASE_MS = 75
/** What looks silly in a hurry goes 1.4 times faster at ×3 and 1.7 times faster at ×6. */
const CALM_POWER = 0.3

/** The time of everything outside the tower: it adds up at the speed of the game, so nothing jumps when the speed changes. */
export class OutsideClock {
  /** Milliseconds at the speed of the game: vehicles, boats, clouds. Never 0, which means that the player wants no motion. */
  motion = 1
  /** Milliseconds for rain, birds and sparkles. */
  calmMotion = 1
  private speed = 0

  /** `speed` is 1 at the normal speed of the game and 0 in pause. */
  advance(elapsed: number, speed: number): void {
    this.speed += (speed - this.speed) * (1 - Math.exp(-elapsed / SPEED_EASE_MS))
    if (Math.abs(speed - this.speed) < 0.01) this.speed = speed
    this.motion += elapsed * this.speed
    this.calmMotion += elapsed * Math.min(this.speed, this.speed ** CALM_POWER)
  }
}
