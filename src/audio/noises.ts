/** Long recordings computed once: people talking far away, rain on a window, plain noise. */

const MURMUR_RATE = 16_000
const MURMUR_SECONDS = 11
const TALKERS_PER_SIDE = 7
const RAIN_RATE = 22_050
const RAIN_SECONDS = 7
const DROPS_PER_SECOND = 26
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

function toBuffer(context: BaseAudioContext, rate: number, seconds: number, fill: (samples: Float32Array) => void): AudioBuffer {
  const length = Math.floor(rate * seconds)
  const seam = Math.floor(rate * SEAM_SECONDS)
  const buffer = context.createBuffer(2, length, rate)
  for (let channel = 0; channel < 2; channel++) {
    const samples = new Float32Array(length + seam)
    fill(samples)
    buffer.copyToChannel(closeLoop(samples, seam), channel)
  }
  return buffer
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

export function murmur(context: BaseAudioContext): AudioBuffer {
  return toBuffer(context, MURMUR_RATE, MURMUR_SECONDS, (samples) => {
    for (let talker = 0; talker < TALKERS_PER_SIDE; talker++) addTalker(samples)
  })
}

export function rainOnGlass(context: BaseAudioContext): AudioBuffer {
  return toBuffer(context, RAIN_RATE, RAIN_SECONDS, (samples) => {
    let previous = 0
    for (let index = 0; index < samples.length; index++) {
      const noise = Math.random() * 2 - 1
      previous += (noise - previous) * 0.35
      samples[index] = previous * 0.16
    }
    for (let drop = 0; drop < DROPS_PER_SECOND * RAIN_SECONDS; drop++) {
      const start = Math.floor(Math.random() * samples.length)
      const frequency = between(700, 2600)
      const fade = between(0.003, 0.012) * RAIN_RATE
      const loudness = Math.random() ** 3 * 0.9
      for (let step = 0; step < fade * 6 && start + step < samples.length; step++) {
        samples[start + step] += Math.sin((2 * Math.PI * frequency * step) / RAIN_RATE) * Math.exp(-step / fade) * loudness * Math.min(1, step / 12)
      }
    }
  })
}

export function plainNoise(context: BaseAudioContext, seconds: number): AudioBuffer {
  return toBuffer(context, context.sampleRate, seconds, (samples) => {
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
  })
}
