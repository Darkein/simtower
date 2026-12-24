export class Rng {
  readonly state = new Uint32Array(1)

  constructor(seed: number) {
    this.state[0] = seed || 1
  }

  next(): number {
    let value = this.state[0]
    value ^= value << 13
    value ^= value >>> 17
    value ^= value << 5
    this.state[0] = value
    return this.state[0]
  }

  between(min: number, max: number): number {
    return min + (this.next() % (max - min + 1))
  }

  chance(percent: number): boolean {
    return this.next() % 100 < percent
  }
}
