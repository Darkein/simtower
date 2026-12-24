import type { PlaceId } from '../data/places.ts'
import type { Weather } from '../render/placeView.ts'
import { compose, type Bar, type Layer } from './composer.ts'
import { Instruments, frequencyOf } from './instruments.ts'
import { SCORES } from './scores.ts'

/** What the music follows. Every number goes from 0 to 1. */
export interface Mood {
  night: number
  morning: number
  /** How full the tower is. */
  fill: number
  weather: Weather
}

/** Longer than the second at which browsers slow down the timers of a hidden page. */
const LOOK_AHEAD_SECONDS = 1.2
const FIRST_SILENCE_SECONDS = 4
const SILENCE_SECONDS = { min: 20, max: 60 }
const PLACE_CHANGE_SECONDS = 3.5
const RESUME_SECONDS = 0.3
const FADE_OUT = 0.35
/** Time constant with which the music follows the hour, the crowd and the weather. */
const MOOD_SECONDS = 6
const ECHO_SECONDS = 2.2
/** Cutoff in hertz of the filter that softens everything, on a clear day. */
const BRIGHTEST = 4600

const LAYERS: Record<Layer, { level: number; pan: number; echo: number }> = {
  lead: { level: 0.2, pan: 0.08, echo: 0.4 },
  counter: { level: 0.06, pan: -0.3, echo: 0.45 },
  chords: { level: 0.075, pan: -0.15, echo: 0.25 },
  pad: { level: 0.02, pan: 0, echo: 0.5 },
  bass: { level: 0.2, pan: 0, echo: 0.05 },
  drums: { level: 0.05, pan: 0.25, echo: 0.15 },
  glints: { level: 0.05, pan: 0.45, echo: 0.8 },
}

const WEATHER_EFFECTS = {
  clear: { density: 0, brightness: 1 },
  rain: { density: -0.08, brightness: 0.75 },
  snow: { density: -0.1, brightness: 0.85 },
  storm: { density: -0.2, brightness: 0.6 },
}

/** Keeps the theme and the first beat of the chords, whatever happens. */
const LOWEST_DENSITY = 0.15

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min)

export function densityOf({ night, morning, fill, weather }: Mood): number {
  const density = 0.45 + fill * 0.35 - night * 0.22 + morning * 0.05 + WEATHER_EFFECTS[weather ?? 'clear'].density
  return Math.max(LOWEST_DENSITY, density)
}

export function tempoOf({ night, morning, weather }: Mood): number {
  return 1 - night * 0.08 + morning * 0.03 - (weather === 'storm' ? 0.03 : 0)
}

/** In the morning the strings and the bass step back; at night they carry the piece. */
function layerLevel(layer: Layer, { night, morning }: Mood): number {
  if (layer === 'pad') return 1 - morning * 0.45 + night * 0.25
  if (layer === 'bass') return 1 - morning * 0.3
  if (layer === 'lead') return 1 - night * 0.18
  return 1
}

/** Plays one piece after the other, with silences in between. `update` has to be called several times per second. */
export class Music {
  private readonly context: BaseAudioContext
  private readonly instruments: Instruments
  private readonly fader: GainNode
  private readonly brightness: BiquadFilterNode
  private readonly channels = {} as Record<Layer, GainNode>
  private place: PlaceId = 'city'
  private mood: Mood = { night: 0, morning: 0, fill: 0, weather: undefined }
  private isRunning = false
  private bars: Bar[] = []
  private barIndex = 0
  private nextBarAt: number
  private lastBarAt = 0
  /** Moment at which the notes cut by a pause have all faded. */
  private silentAt = 0
  private performance = Math.floor(Math.random() * 1000)
  private updatedAt = 0

  constructor(context: BaseAudioContext, instruments: Instruments, output: AudioNode) {
    this.context = context
    this.instruments = instruments
    this.nextBarAt = context.currentTime + FIRST_SILENCE_SECONDS
    this.fader = new GainNode(context, { gain: 0 })
    this.brightness = new BiquadFilterNode(context, { type: 'lowpass', frequency: BRIGHTEST, Q: 0.3 })
    this.brightness.connect(this.fader).connect(output)
    const echo = new ConvolverNode(context, { buffer: this.roomEcho() })
    echo.connect(this.brightness)
    for (const [layer, { level, pan, echo: echoLevel }] of Object.entries(LAYERS)) {
      const channel = new GainNode(context, { gain: level })
      const panner = new StereoPannerNode(context, { pan })
      channel.connect(panner).connect(this.brightness)
      panner.connect(new GainNode(context, { gain: echoLevel })).connect(echo)
      this.channels[layer as Layer] = channel
    }
  }

  /** `isRunning` is false when the game is paused or the music turned off. */
  update(place: PlaceId, mood: Mood, isRunning: boolean): void {
    const now = this.context.currentTime
    this.followMood(mood, now)
    if (isRunning !== this.isRunning) {
      this.isRunning = isRunning
      if (isRunning) this.resume(now)
      else this.stop(now)
    }
    if (place !== this.place) this.changePlace(place, now)
    if (!isRunning) return
    while (this.nextBarAt < now + LOOK_AHEAD_SECONDS) this.playBar()
  }

  private followMood(mood: Mood, now: number): void {
    const share = 1 - Math.exp((this.updatedAt - now) / MOOD_SECONDS)
    const follow = (current: number, goal: number) => current + (goal - current) * (this.updatedAt === 0 ? 1 : share)
    this.updatedAt = now
    this.mood = {
      night: follow(this.mood.night, mood.night),
      morning: follow(this.mood.morning, mood.morning),
      fill: follow(this.mood.fill, mood.fill),
      weather: mood.weather,
    }
    const cutoff = (BRIGHTEST - this.mood.night * 1700 + this.mood.morning * 900) * WEATHER_EFFECTS[mood.weather ?? 'clear'].brightness
    this.brightness.frequency.setTargetAtTime(cutoff, now, MOOD_SECONDS / 2)
  }

  private fade(goal: number, at: number, timeConstant: number): void {
    this.fader.gain.cancelScheduledValues(this.context.currentTime)
    this.fader.gain.setTargetAtTime(goal, at, timeConstant)
  }

  private resume(now: number): void {
    const start = Math.max(now, this.silentAt)
    this.nextBarAt = Math.max(this.nextBarAt, start + RESUME_SECONDS)
    this.fade(1, start, FADE_OUT)
  }

  private stop(now: number): void {
    this.silentAt = now + FADE_OUT * 5
    this.fade(0, now, FADE_OUT)
    this.instruments.stopAll(this.silentAt)
    if (this.lastBarAt <= now) return
    this.barIndex--
    this.nextBarAt = this.lastBarAt
    this.lastBarAt = now
  }

  private changePlace(place: PlaceId, now: number): void {
    this.place = place
    this.bars = []
    this.nextBarAt = now + PLACE_CHANGE_SECONDS
    this.fade(0, now, FADE_OUT * 2)
    this.instruments.stopAll(this.nextBarAt - 0.1)
    if (this.isRunning) this.fader.gain.setTargetAtTime(1, this.nextBarAt - 0.1, 0.05)
  }

  private playBar(): void {
    if (this.bars.length === 0) {
      this.bars = compose(this.place, this.performance++)
      this.barIndex = 0
    }
    const { beatsPerMinute, level } = SCORES[this.place]
    const bar = this.bars[this.barIndex]
    const beatSeconds = 60 / (beatsPerMinute * bar.tempo * tempoOf(this.mood))
    const density = densityOf(this.mood)
    for (const { layer, tone, beat, beats, pitch, velocity, presence, lateness } of bar.notes) {
      if (presence > density) continue
      this.instruments.play({
        tone, frequency: frequencyOf(pitch), start: this.nextBarAt + beat * beatSeconds + lateness, duration: beats * beatSeconds,
        volume: velocity * layerLevel(layer, this.mood) * level, output: this.channels[layer],
      })
    }
    this.lastBarAt = this.nextBarAt
    this.nextBarAt += bar.beats * beatSeconds
    this.barIndex++
    if (this.barIndex < this.bars.length) return
    this.bars = []
    this.nextBarAt += randomBetween(SILENCE_SECONDS.min, SILENCE_SECONDS.max)
  }

  /** The echo of a soft, padded room: noise that fades and gets darker. */
  private roomEcho(): AudioBuffer {
    const { sampleRate } = this.context
    const buffer = this.context.createBuffer(2, Math.floor(sampleRate * ECHO_SECONDS), sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const samples = buffer.getChannelData(channel)
      let smoothed = 0
      for (let index = 0; index < samples.length; index++) {
        const progress = index / samples.length
        smoothed += (Math.random() * 2 - 1 - smoothed) * (0.35 - progress * 0.28)
        samples[index] = smoothed * Math.exp(-progress * 5.5) * Math.min(1, index / (sampleRate * 0.012))
      }
    }
    return buffer
  }
}
