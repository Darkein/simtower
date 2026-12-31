/** Every timbre of the game, made with oscillators and noise. */

interface Struck {
  kind: 'struck'
  /** Each partial fades at its own speed, as in a real string or bar: the bright ones first. */
  partials: { ratio: number; level: number; fade: number }[]
  attack: number
  /** A note at least `from` seconds long is struck again and again, so that it can last. */
  tremolo?: { perSecond: number; from: number }
}
interface Sustained {
  kind: 'sustained'
  /** Strength of each harmonic. */
  harmonics: number[]
  attack: number
  release: number
  /** Cents. */
  vibrato: number
  /** Two slightly detuned voices, in cents. */
  spread: number
}
interface Rubbed {
  kind: 'rubbed'
  center: number
  width: number
  attack: number
  fade: number
}

const TONES = {
  epiano: { kind: 'struck', attack: 0.008, partials: [{ ratio: 1, level: 1, fade: 0.75 }, { ratio: 2, level: 0.22, fade: 0.4 }, { ratio: 3, level: 0.05, fade: 0.18 }] },
  vibes: { kind: 'struck', attack: 0.006, partials: [{ ratio: 1, level: 1, fade: 0.95 }, { ratio: 4, level: 0.1, fade: 0.16 }] },
  marimba: { kind: 'struck', attack: 0.004, partials: [{ ratio: 1, level: 1, fade: 0.5 }, { ratio: 3.93, level: 0.13, fade: 0.07 }] },
  celesta: { kind: 'struck', attack: 0.005, partials: [{ ratio: 1, level: 1, fade: 0.8 }, { ratio: 3, level: 0.07, fade: 0.2 }, { ratio: 4.1, level: 0.05, fade: 0.1 }] },
  guitar: { kind: 'struck', attack: 0.004, partials: [{ ratio: 1, level: 1, fade: 0.5 }, { ratio: 2, level: 0.4, fade: 0.3 }, { ratio: 3, level: 0.16, fade: 0.15 }] },
  /** Two strings per note, never quite in tune with each other. */
  oud: { kind: 'struck', attack: 0.005, partials: [{ ratio: 1, level: 0.8, fade: 0.55 }, { ratio: 1.003, level: 0.3, fade: 0.45 }, { ratio: 2, level: 0.36, fade: 0.26 }, { ratio: 3, level: 0.18, fade: 0.13 }, { ratio: 4, level: 0.06, fade: 0.07 }] },
  qanun: { kind: 'struck', attack: 0.004, partials: [{ ratio: 1, level: 0.9, fade: 0.7 }, { ratio: 2, level: 0.36, fade: 0.4 }, { ratio: 3, level: 0.12, fade: 0.2 }] },
  /** Two strings per note, as the lute, but higher, brighter and shorter. */
  mandolin: { kind: 'struck', attack: 0.004, tremolo: { perSecond: 12.5, from: 0.9 }, partials: [{ ratio: 1, level: 0.85, fade: 0.34 }, { ratio: 1.0016, level: 0.32, fade: 0.3 }, { ratio: 2, level: 0.42, fade: 0.19 }, { ratio: 3, level: 0.2, fade: 0.1 }, { ratio: 4, level: 0.09, fade: 0.06 }, { ratio: 5, level: 0.04, fade: 0.04 }] },
  harp: { kind: 'struck', attack: 0.005, partials: [{ ratio: 1, level: 1, fade: 0.8 }, { ratio: 2, level: 0.28, fade: 0.4 }, { ratio: 3, level: 0.08, fade: 0.18 }] },
  bass: { kind: 'struck', attack: 0.012, partials: [{ ratio: 1, level: 1, fade: 0.7 }, { ratio: 2, level: 0.45, fade: 0.45 }, { ratio: 3, level: 0.14, fade: 0.2 }] },
  bell: { kind: 'struck', attack: 0.003, partials: [{ ratio: 1, level: 1, fade: 0.4 }, { ratio: 2.76, level: 0.22, fade: 0.14 }, { ratio: 5.4, level: 0.05, fade: 0.05 }] },
  /** Far away. The hum an octave below outlives everything, and the third is minor. */
  churchBell: { kind: 'struck', attack: 0.006, partials: [{ ratio: 0.5, level: 0.4, fade: 1.9 }, { ratio: 1, level: 0.7, fade: 1.2 }, { ratio: 1.19, level: 0.45, fade: 0.9 }, { ratio: 1.5, level: 0.2, fade: 0.6 }, { ratio: 2, level: 0.5, fade: 0.55 }, { ratio: 2.6, level: 0.15, fade: 0.25 }] },
  wood: { kind: 'struck', attack: 0.002, partials: [{ ratio: 1, level: 1, fade: 0.028 }, { ratio: 2.57, level: 0.3, fade: 0.012 }] },
  /** The middle and the rim of a frame drum. The notes of the drums are all C5: the middle sounds far below. */
  drum: { kind: 'struck', attack: 0.006, partials: [{ ratio: 0.17, level: 2, fade: 0.14 }, { ratio: 0.31, level: 0.5, fade: 0.05 }] },
  metal: { kind: 'struck', attack: 0.001, partials: [{ ratio: 1, level: 1, fade: 0.05 }, { ratio: 1.51, level: 0.6, fade: 0.035 }, { ratio: 2.34, level: 0.3, fade: 0.02 }] },
  flute: { kind: 'sustained', attack: 0.07, release: 0.14, vibrato: 7, spread: 0, harmonics: [1, 0.16, 0.07, 0.015] },
  strings: { kind: 'sustained', attack: 0.7, release: 0.55, vibrato: 0, spread: 5, harmonics: [1, 0.32, 0.16, 0.06, 0.03] },
  cello: { kind: 'sustained', attack: 0.25, release: 0.3, vibrato: 5, spread: 0, harmonics: [1, 0.4, 0.2, 0.09, 0.04] },
  brush: { kind: 'rubbed', center: 2600, width: 0.6, attack: 0.03, fade: 0.09 },
  rim: { kind: 'rubbed', center: 1900, width: 1.4, attack: 0.004, fade: 0.026 },
  gravel: { kind: 'rubbed', center: 850, width: 0.45, attack: 0.02, fade: 0.13 },
  shaker: { kind: 'rubbed', center: 4200, width: 1.1, attack: 0.018, fade: 0.03 },
} satisfies Record<string, Struck | Sustained | Rubbed>

export type Tone = keyof typeof TONES

/** Partials above this are left out: they would only sound harsh. */
const HIGHEST_PARTIAL = 5200
const VIBRATO_HERTZ = 4.8
const VIBRATO_DELAY = 0.35
const NOISE_SECONDS = 2
/** How loud a tremolo is once the first pick has faded, then at the end of the note. The hand comes back lighter than it goes. */
const TREMOLO = { start: 0.5, end: 0.72, back: 0.82 }
/** The pick stops the string for an instant before it lets go: without it, the ear would hear one long note. */
const PICK_CONTACT_SECONDS = 0.008
/** Time constants after which a note cannot be heard any more. */
const SILENT_AFTER = 6

export const frequencyOf = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12)

/** Every pick after the first one, in seconds from the start of the note. None so late that the end of the note would cut it. */
function tremoloPicks(duration: number, perSecond: number): { at: number; strength: number }[] {
  const picks: { at: number; strength: number }[] = []
  let at = 1.5 / perSecond
  while (at < duration - 1 / perSecond) {
    const swell = TREMOLO.start + (TREMOLO.end - TREMOLO.start) * (at / duration)
    picks.push({ at, strength: swell * (picks.length % 2 === 0 ? TREMOLO.back : 1) * (0.93 + Math.random() * 0.14) })
    at += (0.94 + Math.random() * 0.12) / perSecond
  }
  return picks
}

export interface Played {
  tone: Tone
  frequency: number
  start: number
  duration: number
  volume: number
  output: AudioNode
}

export class Instruments {
  private readonly noise: AudioBuffer
  private readonly context: BaseAudioContext
  private readonly waves = new Map<Tone, PeriodicWave>()
  private readonly sources = new Set<AudioScheduledSourceNode>()

  constructor(context: BaseAudioContext) {
    this.context = context
    this.noise = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate)
    const samples = this.noise.getChannelData(0)
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
  }

  play(note: Played): void {
    const tone: Struck | Sustained | Rubbed = TONES[note.tone]
    if (tone.kind === 'struck') this.strike(tone, note)
    else if (tone.kind === 'sustained') this.sustain(tone, note)
    else this.rub(tone, note)
  }

  stopAll(at: number): void {
    for (const source of this.sources) source.stop(at)
    this.sources.clear()
  }

  private run(source: AudioScheduledSourceNode, start: number, stop: number): void {
    source.start(start)
    source.stop(stop)
    this.sources.add(source)
    source.onended = () => this.sources.delete(source)
  }

  private strike({ partials, attack, tremolo }: Struck, { frequency, start, duration, volume, output }: Played): void {
    const release = 0.12
    const picks = tremolo && duration >= tremolo.from ? tremoloPicks(duration, tremolo.perSecond) : []
    for (const { ratio, level, fade } of partials) {
      if (ratio > 1 && frequency * ratio > HIGHEST_PARTIAL) continue
      const end = start + Math.max(duration, attack)
      const stop = Math.min(start + (picks.length > 0 ? duration : 0) + fade * SILENT_AFTER, end + release * SILENT_AFTER)
      const oscillator = new OscillatorNode(this.context, { frequency: frequency * ratio })
      const envelope = new GainNode(this.context, { gain: 0 })
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(volume * level, start + attack)
      envelope.gain.setTargetAtTime(0, start + attack, fade)
      for (const { at, strength } of picks) {
        envelope.gain.setTargetAtTime(0, start + at - PICK_CONTACT_SECONDS, PICK_CONTACT_SECONDS * 1.5)
        envelope.gain.setTargetAtTime(volume * level * strength, start + at, attack / 2)
        envelope.gain.setTargetAtTime(0, start + at + attack * 1.5, fade)
      }
      if (end < stop) envelope.gain.setTargetAtTime(0, end, Math.min(release, fade))
      oscillator.connect(envelope).connect(output)
      this.run(oscillator, start, stop)
    }
  }

  private sustain(tone: Sustained, { frequency, start, duration, volume, output, tone: name }: Played): void {
    const end = start + Math.max(duration, tone.attack)
    const stop = end + tone.release * SILENT_AFTER
    const envelope = new GainNode(this.context, { gain: 0 })
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(volume, start + tone.attack)
    envelope.gain.setTargetAtTime(0, end, tone.release)
    envelope.connect(output)
    const detunes = tone.spread > 0 ? [-tone.spread, tone.spread] : [0]
    for (const detune of detunes) {
      const oscillator = new OscillatorNode(this.context, { frequency, detune, periodicWave: this.waveOf(name, tone.harmonics) })
      oscillator.connect(envelope)
      if (tone.vibrato > 0 && duration > VIBRATO_DELAY * 2) this.addVibrato(oscillator, tone.vibrato, start, stop)
      this.run(oscillator, start, stop)
    }
  }

  private addVibrato(oscillator: OscillatorNode, cents: number, start: number, stop: number): void {
    const vibrato = new OscillatorNode(this.context, { frequency: VIBRATO_HERTZ })
    const depth = new GainNode(this.context, { gain: 0 })
    depth.gain.setValueAtTime(0, start + VIBRATO_DELAY)
    depth.gain.linearRampToValueAtTime(cents, start + VIBRATO_DELAY * 2)
    vibrato.connect(depth).connect(oscillator.detune)
    this.run(vibrato, start, stop)
  }

  private rub({ center, width, attack, fade }: Rubbed, { start, volume, output }: Played): void {
    const source = new AudioBufferSourceNode(this.context, { buffer: this.noise, loop: true })
    const envelope = new GainNode(this.context, { gain: 0 })
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(volume, start + attack)
    envelope.gain.setTargetAtTime(0, start + attack, fade)
    source.connect(new BiquadFilterNode(this.context, { type: 'bandpass', frequency: center, Q: width })).connect(envelope).connect(output)
    source.start(start, Math.random() * NOISE_SECONDS)
    source.stop(start + attack + fade * SILENT_AFTER)
  }

  private waveOf(name: Tone, harmonics: number[]): PeriodicWave {
    let wave = this.waves.get(name)
    if (!wave) {
      const real = new Float32Array(harmonics.length + 1)
      const imag = Float32Array.from([0, ...harmonics])
      wave = this.context.createPeriodicWave(real, imag, { disableNormalization: true })
      this.waves.set(name, wave)
    }
    return wave
  }
}
