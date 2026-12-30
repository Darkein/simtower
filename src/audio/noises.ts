/** Long recordings computed once: people talking far away, rain on a window, a fountain, crickets, plain noise. */

/** In stereo. */
export interface Recording {
  rate: number
  channels: Float32Array<ArrayBuffer>[]
}

const PLAIN_SECONDS = 10
const MURMUR_RATE = 16_000
const MURMUR_SECONDS = 11
const TALKERS_PER_SIDE = 7
const RAIN_RATE = 22_050
const RAIN_SECONDS = 7
const FOUNTAIN_SECONDS = 11
const CRICKETS_RATE = 16_000
const CRICKETS_SECONDS = 13
const CRICKETS_PER_SIDE = 3
const SEAM_SECONDS = 0.25

const between = (min: number, max: number) => min + Math.random() * (max - min)

/** Blends the end into the beginning, so that the loop has no seam. */
function closeLoop(samples: Float32Array<ArrayBuffer>, seam: number): Float32Array<ArrayBuffer> {
  const length = samples.length - seam
  for (let index = 0; index < seam; index++) {
    const share = index / seam
    samples[index] = samples[index] * Math.sqrt(share) + samples[length + index] * Math.sqrt(1 - share)
  }
  return samples.slice(0, length)
}

function record(rate: number, seconds: number, fill: (samples: Float32Array) => void): Recording {
  const seam = Math.floor(rate * SEAM_SECONDS)
  const channels = [0, 1].map(() => {
    const samples = new Float32Array(Math.floor(rate * seconds) + seam)
    fill(samples)
    return closeLoop(samples, seam)
  })
  return { rate, channels }
}

/** Resonance of a mouth or of a drop: a filter that rings at one frequency. */
class Resonator {
  private last = 0
  private beforeLast = 0
  private readonly feedback: number
  private readonly damping: number
  private readonly gain: number

  constructor(frequency: number, bandwidth: number, rate: number) {
    const radius = Math.exp((-Math.PI * bandwidth) / rate)
    this.feedback = 2 * radius * Math.cos((2 * Math.PI * frequency) / rate)
    this.damping = radius * radius
    this.gain = 1 - radius
  }

  next(input: number): number {
    const output = input * this.gain + this.feedback * this.last - this.damping * this.beforeLast
    this.beforeLast = this.last
    this.last = output
    return output
  }
}

/** One person: groups of syllables without words, with pauses to listen. */
function addTalker(samples: Float32Array): void {
  const voice = between(95, 215)
  const loudness = between(0.4, 1)
  let index = Math.floor(between(0, 1) * MURMUR_RATE)
  let phase = 0
  while (index < samples.length) {
    const syllables = Math.floor(between(2, 8))
    for (let syllable = 0; syllable < syllables; syllable++) {
      const length = Math.floor(between(0.11, 0.26) * MURMUR_RATE)
      const throat = new Resonator(between(320, 720), 110, MURMUR_RATE)
      const mouth = new Resonator(between(900, 1900), 190, MURMUR_RATE)
      const pitch = voice * between(0.88, 1.14)
      for (let step = 0; step < length && index < samples.length; step++, index++) {
        phase += pitch / MURMUR_RATE
        const isPulse = phase >= 1
        if (isPulse) phase -= 1
        const breath = (isPulse ? 6 : 0) + (Math.random() - 0.5) * 0.25
        samples[index] += (throat.next(breath) + mouth.next(breath) * 0.35) * Math.sin((Math.PI * step) / length) * loudness
      }
    }
    index += Math.floor(between(0.25, 1.6) * MURMUR_RATE)
  }
}

export function murmur(): Recording {
  return record(MURMUR_RATE, MURMUR_SECONDS, (samples) => {
    for (let talker = 0; talker < TALKERS_PER_SIDE; talker++) addTalker(samples)
  })
}

interface Drops {
  perSecond: number
  /** Hertz. */
  low: number
  high: number
  /** Seconds. */
  shortest: number
  longest: number
  /** How rare the loud ones are. */
  rarity: number
  loudest: number
  hiss: number
}

function fallingWater(seconds: number, { perSecond, low, high, shortest, longest, rarity, loudest, hiss }: Drops): Recording {
  return record(RAIN_RATE, seconds, (samples) => {
    let previous = 0
    for (let index = 0; index < samples.length; index++) {
      const noise = Math.random() * 2 - 1
      previous += (noise - previous) * 0.35
      samples[index] = previous * hiss
    }
    for (let drop = 0; drop < perSecond * seconds; drop++) {
      const start = Math.floor(Math.random() * samples.length)
      const frequency = between(low, high)
      const fade = between(shortest, longest) * RAIN_RATE
      const loudness = Math.random() ** rarity * loudest
      for (let step = 0; step < fade * 6 && start + step < samples.length; step++) {
        samples[start + step] += Math.sin((2 * Math.PI * frequency * step) / RAIN_RATE) * Math.exp(-step / fade) * loudness * Math.min(1, step / 12)
      }
    }
  })
}

export const rainOnGlass = () => fallingWater(RAIN_SECONDS, { perSecond: 26, low: 700, high: 2600, shortest: 0.003, longest: 0.012, rarity: 3, loudest: 0.9, hiss: 0.16 })
/** Many soft drops, deeper than the rain: none of them stands out, so that nobody counts them. */
export const fountain = () => fallingWater(FOUNTAIN_SECONDS, { perSecond: 110, low: 320, high: 1250, shortest: 0.006, longest: 0.02, rarity: 2, loudest: 0.3, hiss: 0.14 })

/** One cricket: chirps of a few very short pulses, in groups, with rests so that the ear can forget it. */
function addCricket(samples: Float32Array, loudness: number): void {
  const frequency = between(3300, 4300)
  const pulses = Math.floor(between(3, 5))
  const pulseLength = Math.floor(between(0.016, 0.022) * CRICKETS_RATE)
  const pulseGap = Math.floor(between(0.028, 0.036) * CRICKETS_RATE)
  const chirpGap = between(0.42, 0.75)
  let index = Math.floor(between(0, 2) * CRICKETS_RATE)
  while (index < samples.length) {
    const chirps = Math.floor(between(4, 11))
    for (let chirp = 0; chirp < chirps; chirp++) {
      const strength = loudness * Math.sin((Math.PI * (chirp + 1)) / (chirps + 1)) ** 0.5
      for (let pulse = 0; pulse < pulses; pulse++) {
        const start = index + pulse * pulseGap
        const swell = (pulse + 1.5) / (pulses + 0.5)
        for (let step = 0; step < pulseLength && start + step < samples.length; step++) {
          samples[start + step] += Math.sin((2 * Math.PI * frequency * step) / CRICKETS_RATE) * Math.sin((Math.PI * step) / pulseLength) ** 2 * strength * swell
        }
      }
      index += Math.floor(chirpGap * between(0.94, 1.08) * CRICKETS_RATE)
    }
    index += Math.floor(between(0.8, 3.5) * CRICKETS_RATE)
  }
}

export function crickets(): Recording {
  return record(CRICKETS_RATE, CRICKETS_SECONDS, (samples) => {
    for (let cricket = 0; cricket < CRICKETS_PER_SIDE; cricket++) addCricket(samples, 0.5 / (cricket + 1))
  })
}

export function plainNoise(sampleRate: number): Recording {
  return record(sampleRate, PLAIN_SECONDS, (samples) => {
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
  })
}
