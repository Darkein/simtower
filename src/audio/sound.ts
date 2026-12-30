import type { PlaceId } from '../data/places.ts'
import type { Weather } from '../render/placeView.ts'
import { TICKS_PER_DAY, at, timeOfDay } from '../sim/time.ts'
import type { GameEvent } from '../sim/world.ts'
import { Instruments, type Tone } from './instruments.ts'
import { Music, type Mood } from './music.ts'
import type { Noises } from './noiseWorker.ts'
import type { Recording } from './noises.ts'

const MUSIC_UPDATE_MS = 200
const MUSIC_LEVEL = 0.9
/** Real seconds for the freshness of the morning to wear off once the day has broken. */
const MORNING_SECONDS = 50
/** Long enough for the last notes to fade. */
const SLEEP_AFTER_MS = 5000
const LIFT_BELL_SECONDS = 2.5
const LIFT_BELLS = [[988, 784], [988, 740], [880, 698], [1047, 784]]

type AmbienceName = 'traffic' | 'hum' | 'waves' | 'foam' | 'wind' | 'crowd' | 'rain' | 'crickets' | 'fountain'

/** How loud the wind is, by day and in full night. */
const WINDS: Partial<Record<PlaceId, { day: number; night: number }>> = {
  mountain: { day: 0.16, night: 0.2 },
  desert: { day: 0.13, night: 0.06 },
}
const CRICKETS: Partial<Record<PlaceId, number>> = { desert: 0.11, oldTown: 0.08 }
/** Darkness at which the first crickets are heard, and at which all of them sing. */
const CRICKETS_FROM = 0.25
const CRICKETS_FULL = 0.75
/** The bells of the town, when the day starts, at noon and when it ends: hour, and number of strokes. */
const BELL_HOURS = [{ time: at(8), strokes: 3 }, { time: at(12), strokes: 6 }, { time: at(19), strokes: 4 }]
const BELL_PITCHES = [330, 440]
const BELL_STROKE_SECONDS = 1.7
/** At the highest speed, a day passes too fast to ring every time. */
const BELL_REST_SECONDS = 50

const SWIFTS_LEVEL = 0.018

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min)

/** How loud each sound of the outside is. `night` and `fill` go from 0 to 1. */
export function ambienceLevels(place: PlaceId, night: number, fill: number, weather: Weather): Record<AmbienceName, number> {
  const isStorm = weather === 'storm'
  const wind = WINDS[place]
  const areCricketsAwake = weather === undefined
  return {
    traffic: place === 'city' ? 0.22 * (1 - night * 0.75) : 0,
    hum: place === 'city' ? 0.14 + night * 0.08 : 0,
    waves: place === 'sea' ? 0.17 + night * 0.05 : 0,
    foam: place === 'sea' ? 0.045 : 0,
    wind: isStorm ? 0.5 : wind ? wind.day + night * (wind.night - wind.day) : 0,
    crowd: fill * 0.065 * (1 - night * 0.7),
    rain: weather === 'rain' ? 0.2 : 0,
    crickets: areCricketsAwake ? (CRICKETS[place] ?? 0) * Math.min(1, Math.max(0, (night - CRICKETS_FROM) / (CRICKETS_FULL - CRICKETS_FROM))) : 0,
    fountain: place === 'oldTown' ? 0.15 : 0,
  }
}

/** Strokes to ring when the time has gone from one tick to another. None after a jump: another game has been opened. */
export function bellStrokes(from: number, to: number): number {
  if (to <= from || to - from > at(1)) return 0
  return BELL_HOURS.find(({ time }) => timeOfDay(to + TICKS_PER_DAY - time) < to - from)?.strokes ?? 0
}

/** Everything is synthesized: no audio file. `start` is called once, at the first click, as browsers require. */
export class Sound {
  private context: AudioContext | undefined
  private instruments!: Instruments
  private music!: Music
  private musicVolume!: GainNode
  private effects!: GainNode
  /** Missing until the noises are computed. */
  private noise: AudioBuffer | undefined
  private ambience: Partial<Record<AmbienceName, GainNode>> = {}
  /** Loops of a few places only: even silent, a loop has to be computed, so each one starts when it is first heard. */
  private asleep: Partial<Record<AmbienceName, () => GainNode>> = {}
  private neededAt = 0
  private lastElevator = 0
  private ambienceAt = 0
  private nextPasserAt = 0
  private nextCupAt = 0
  private tick = 0
  private bellsRestUntil = 0
  private place: PlaceId = 'city'
  private mood: Mood = { night: 0, morning: 0, fill: 0, weather: undefined }
  private isPaused = true
  private volumes = { music: 0, effects: 0 }

  /** Opening the sound card blocks the page for a moment: better while the game loads than at the first tap. */
  constructor() {
    setTimeout(() => this.build())
  }

  start(): void {
    this.build()
    this.computeNoises()
    this.stayAwake()
    setInterval(() => this.updateMusic(), MUSIC_UPDATE_MS)
  }

  /** Nothing is drawn while the page is hidden: `setAmbience` would not say that the game is paused. */
  rest(): void {
    this.isPaused = true
    void this.context?.suspend()
  }

  setVolumes(music: number, effects: number): void {
    this.volumes = { music, effects }
    if (!this.context) return
    this.musicVolume.gain.setTargetAtTime(music * MUSIC_LEVEL, this.context.currentTime, 0.1)
    this.effects.gain.setTargetAtTime(effects, this.context.currentTime, 0.1)
  }

  /** `night` and `fill` go from 0 to 1. */
  setAmbience(place: PlaceId, tick: number, night: number, fill: number, weather: Weather, isPaused: boolean): void {
    if (!this.context) return
    const now = this.context.currentTime
    this.followMorning(night, isPaused)
    if (place === 'oldTown' && place === this.place && !isPaused) this.ringBells(this.tick, tick, now)
    this.tick = tick
    this.place = place
    this.isPaused = isPaused
    this.mood = { ...this.mood, night, fill, weather }
    const levels = ambienceLevels(place, night, fill, weather)
    for (const [name, wake] of Object.entries(this.asleep) as [AmbienceName, () => GainNode][]) {
      if (levels[name] === 0) continue
      this.ambience[name] = wake()
      delete this.asleep[name]
    }
    for (const [name, volume] of Object.entries(this.ambience)) {
      volume.gain.setTargetAtTime(isPaused ? 0 : levels[name as AmbienceName], now, isPaused ? 0.3 : 1.2)
    }
    if (!isPaused) this.playPassers(now)
  }

  play(event: GameEvent): void {
    switch (event.type) {
      case 'built':
        this.strike('wood', 190, 0, 0.2)
        this.strike('wood', 240, 0.09, 0.15)
        this.strike('marimba', 523, 0.13, 0.1)
        break
      case 'demolished':
        this.thud(95, 0.35)
        this.strike('wood', 130, 0.06, 0.25)
        break
      case 'cleared':
        this.dropRubble()
        // The light falls on what was under it.
        if (event.find) {
          ;[440, 554, 659, 880, 1109].forEach((frequency, index) => this.strike('harp', frequency, 0.55 + index * 0.075, 0.095, 1.2))
          this.strike('celesta', 1760, 0.98, 0.07, 1.4)
        }
        break
      // Handed over with care, then paid.
      case 'findGiven':
        this.thud(110, 0.16)
        ;[880, 659, 554].forEach((frequency, index) => this.strike('harp', frequency, 0.12 + index * 0.11, 0.12, 0.8))
        this.strike('bell', 2093, 0.5, 0.06, 0.8)
        break
      case 'request':
        this.strike('bell', 1319, 0, 0.09)
        this.strike('bell', 1319, 0.17, 0.06)
        break
      case 'incident':
        this.strike('epiano', 392, 0, 0.17, 0.2)
        this.strike('epiano', 311, 0.2, 0.17, 0.4)
        this.strike('epiano', 156, 0.2, 0.12, 0.4)
        break
      // The stamp on the paper, then the bells of the till.
      case 'success':
        this.thud(120, 0.14)
        ;[659, 784, 1047].forEach((frequency, index) => this.strike('vibes', frequency, 0.16 + index * 0.09, 0.14))
        this.strike('bell', 2093, 0.5, 0.06, 0.8)
        break
      case 'guideStep':
        this.thud(120, 0.14)
        ;[523, 659, 784, 1047].forEach((frequency, index) => this.strike('celesta', frequency, 0.16 + index * 0.08, 0.13))
        this.strike('epiano', 262, 0.4, 0.07, 1)
        break
      case 'expired':
        this.strike('epiano', 330, 0, 0.09, 0.4)
        this.strike('epiano', 277, 0.22, 0.08, 0.6)
        break
      case 'guideNote':
        ;[784, 1047].forEach((frequency, index) => this.strike('celesta', frequency, index * 0.12, 0.1))
        break
      case 'storm':
        this.slide(220, 330, 0, 0.9, 0.09)
        this.slide(330, 220, 0.9, 0.9, 0.09)
        break
      case 'finished':
        ;[392, 523, 659, 784, 1047, 784, 1047, 1319].forEach((frequency, index) => this.strike('vibes', frequency, index * 0.16, 0.1, 1.2))
        ;[131, 196, 262, 330].forEach((frequency) => this.strike('epiano', frequency, 1.12, 0.06, 2))
        break
      case 'star':
        ;[523, 659, 784, 1047, 1319].forEach((frequency, index) => this.strike('vibes', frequency, index * 0.13, 0.12, 0.9))
        break
      case 'feat':
        ;[392, 523, 659, 523, 659, 784].forEach((frequency, index) => this.strike('vibes', frequency, index * 0.12, 0.11, 0.8))
        this.strike('bell', 1568, 0.72, 0.07, 1)
        break
      case 'review':
        if (event.rating >= 4) this.strike('celesta', 1319, 0, 0.05)
        if (event.rating < 2.5) this.strike('wood', 170, 0, 0.12)
        break
    }
  }

  refuse(): void {
    this.strike('wood', 165, 0, 0.3)
    this.strike('wood', 140, 0.11, 0.3)
  }

  elevatorArrives(): void {
    if (!this.context || this.context.currentTime - this.lastElevator < LIFT_BELL_SECONDS) return
    this.lastElevator = this.context.currentTime
    const [first, second] = LIFT_BELLS[Math.floor(Math.random() * LIFT_BELLS.length)]
    this.strike('bell', first, 0, 0.05)
    this.strike('bell', second, 0.24, 0.05)
  }

  private build(): void {
    if (this.context) return
    const context = this.context = new AudioContext()
    this.instruments = new Instruments(context)
    this.musicVolume = new GainNode(context, { gain: 0 })
    this.musicVolume.connect(context.destination)
    this.effects = new GainNode(context, { gain: 0 })
    this.effects.connect(context.destination)
    this.music = new Music(context, new Instruments(context), this.musicVolume)
    this.setVolumes(this.volumes.music, this.volumes.effects)
  }

  private computeNoises(): void {
    const worker = new Worker(new URL('./noiseWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Noises>) => {
      this.startAmbience(data)
      worker.terminate()
    }
    worker.postMessage(this.context!.sampleRate)
  }

  private startAmbience({ plain, crowd, rain, crickets, fountain }: Noises): void {
    const noise = this.noise = this.bufferOf(plain)
    this.ambience = {
      traffic: this.loop(noise, { type: 'lowpass', frequency: 220 }),
      hum: this.loop(noise, { type: 'lowpass', frequency: 110 }, [0.031, 0.047]),
      waves: this.loop(noise, { type: 'lowpass', frequency: 480 }, [0.09, 0.067]),
      foam: this.loop(noise, { type: 'bandpass', frequency: 1500, Q: 0.5 }, [0.09, 0.067]),
      wind: this.loop(noise, { type: 'bandpass', frequency: 340, Q: 1.4 }, [0.071, 0.043], 130),
      crowd: this.loop(this.bufferOf(crowd), { type: 'lowpass', frequency: 1500 }),
      rain: this.loop(this.bufferOf(rain), { type: 'highpass', frequency: 350 }),
    }
    this.asleep = {
      crickets: () => this.loop(this.bufferOf(crickets), { type: 'lowpass', frequency: 5200 }, [0.037, 0.053]),
      fountain: () => this.loop(this.bufferOf(fountain), { type: 'lowpass', frequency: 1700 }, [0.11, 0.083]),
    }
  }

  private ringBells(from: number, to: number, now: number): void {
    const strokes = bellStrokes(from, to)
    if (strokes === 0 || now < this.bellsRestUntil) return
    this.bellsRestUntil = now + BELL_REST_SECONDS
    for (let stroke = 0; stroke < strokes; stroke++) {
      this.strike('churchBell', BELL_PITCHES[stroke % BELL_PITCHES.length], stroke * BELL_STROKE_SECONDS * randomBetween(0.97, 1.03), 0.045, 8)
    }
  }

  private bufferOf({ rate, channels }: Recording): AudioBuffer {
    const buffer = this.context!.createBuffer(channels.length, channels[0].length, rate)
    channels.forEach((samples, channel) => buffer.copyToChannel(samples, channel))
    return buffer
  }

  private stayAwake(): void {
    this.neededAt = performance.now()
    if (this.context!.state !== 'running') void this.context!.resume()
  }

  /** A silent audio graph would still be computed, and drain the battery. */
  private updateMusic(): void {
    const { music, effects } = this.volumes
    if (!this.isPaused && music + effects > 0) this.stayAwake()
    else if (this.context!.state === 'running' && performance.now() - this.neededAt > SLEEP_AFTER_MS) void this.context!.suspend()
    this.music.update(this.place, this.mood, !this.isPaused && this.volumes.music > 0)
  }

  /** The night fades at dawn: that is when the morning starts. */
  private followMorning(night: number, isPaused: boolean): void {
    const now = this.context!.currentTime
    const elapsed = now - this.ambienceAt
    this.ambienceAt = now
    if (isPaused) return
    if (night < this.mood.night) this.mood.morning = 1
    else if (night > this.mood.night) this.mood.morning = 0
    else this.mood.morning *= Math.exp(-elapsed / MORNING_SECONDS)
  }

  /** Now and then something goes by: a car, gulls, swifts, a cup on its saucer. */
  private playPassers(now: number): void {
    const { night, fill, weather } = this.mood
    if (now > this.nextCupAt) {
      this.nextCupAt = now + randomBetween(3, 11)
      if (fill > 0.15 && night < 0.6) this.strike('metal', randomBetween(1900, 2700), 0, 0.02 * fill)
    }
    if (now < this.nextPasserAt) return
    if (this.place === 'city') {
      this.nextPasserAt = now + randomBetween(6, 16) * (1 + night)
      this.passCar(now, 0.09 * (1 - night * 0.45))
    } else if (this.place === 'sea' && night < 0.5) {
      this.nextPasserAt = now + randomBetween(9, 22)
      const cries = Math.floor(randomBetween(2, 5))
      const pitch = randomBetween(1050, 1300)
      for (let cry = 0; cry < cries; cry++) this.slide(pitch - cry * 80, (pitch - cry * 80) * 0.66, cry * 0.23, 0.18, 0.018)
    } else if (this.place === 'oldTown' && night < 0.6 && !weather) {
      this.nextPasserAt = now + randomBetween(10, 28)
      this.passSwifts(now)
    }
  }

  private passCar(now: number, volume: number): void {
    if (!this.noise) return
    const duration = randomBetween(4, 8)
    const side = Math.random() < 0.5 ? -0.8 : 0.8
    const source = new AudioBufferSourceNode(this.context!, { buffer: this.noise, loop: true })
    const filter = new BiquadFilterNode(this.context!, { type: 'bandpass', frequency: 300, Q: 0.7 })
    const envelope = new GainNode(this.context!, { gain: 0 })
    const panner = new StereoPannerNode(this.context!, { pan: side })
    filter.frequency.setValueAtTime(380, now)
    filter.frequency.linearRampToValueAtTime(240, now + duration)
    envelope.gain.setValueAtTime(0, now)
    envelope.gain.linearRampToValueAtTime(volume, now + duration * 0.45)
    envelope.gain.linearRampToValueAtTime(0, now + duration)
    panner.pan.setValueAtTime(side, now)
    panner.pan.linearRampToValueAtTime(-side, now + duration)
    source.connect(filter).connect(envelope).connect(panner).connect(this.effects)
    source.start(now, Math.random() * this.noise.duration)
    source.stop(now + duration)
  }

  /** A few of them chase each other over the roofs: thin, trembling screams that slide down. */
  private passSwifts(now: number): void {
    if (!this.context || this.volumes.effects === 0) return
    const side = Math.random() < 0.5 ? -0.7 : 0.7
    const panner = new StereoPannerNode(this.context, { pan: side })
    panner.pan.setValueAtTime(side, now)
    panner.pan.linearRampToValueAtTime(-side, now + 3)
    panner.connect(this.effects)
    const screams = Math.floor(randomBetween(3, 7))
    for (let scream = 0; scream < screams; scream++) {
      const start = now + 0.1 + scream * 0.38 + randomBetween(0, 0.2)
      const end = start + randomBetween(0.3, 0.6)
      const pitch = randomBetween(3700, 4300)
      const voice = new OscillatorNode(this.context, { frequency: pitch })
      voice.frequency.setValueAtTime(pitch, start)
      voice.frequency.linearRampToValueAtTime(pitch * 1.09, start + 0.09)
      voice.frequency.linearRampToValueAtTime(pitch * 0.86, end)
      const trembling = new OscillatorNode(this.context, { frequency: randomBetween(38, 50) })
      trembling.connect(new GainNode(this.context, { gain: 170 })).connect(voice.frequency)
      const envelope = new GainNode(this.context, { gain: 0 })
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(SWIFTS_LEVEL * Math.sin((Math.PI * (scream + 1)) / (screams + 1)), start + 0.08)
      envelope.gain.linearRampToValueAtTime(0, end)
      voice.connect(envelope).connect(panner)
      for (const oscillator of [voice, trembling]) {
        oscillator.start(start)
        oscillator.stop(end + 0.05)
      }
    }
  }

  /** The heap slides, its stones knock against each other, then the dust settles. */
  private dropRubble(): void {
    this.thud(75, 0.35)
    ;[0, 0.09, 0.2, 0.34].forEach((delay, index) => this.strike('gravel', 0, delay * randomBetween(0.85, 1.15), 0.4 - index * 0.08))
    for (let stone = 0; stone < 9; stone++) {
      const delay = 0.03 + (stone / 9) ** 1.4 * 0.62
      this.strike('wood', randomBetween(110, 330), delay + randomBetween(0, 0.04), randomBetween(0.1, 0.2) * (1 - delay))
    }
  }

  private strike(tone: Tone, frequency: number, delay: number, volume: number, duration = 0.5): void {
    if (!this.context || this.volumes.effects === 0) return
    this.stayAwake()
    this.instruments.play({ tone, frequency, start: this.context.currentTime + delay, duration, volume, output: this.effects })
  }

  private slide(from: number, to: number, delay: number, duration: number, volume: number): void {
    if (!this.context || this.volumes.effects === 0) return
    this.stayAwake()
    const start = this.context.currentTime + delay
    const oscillator = new OscillatorNode(this.context, { type: 'triangle', frequency: from })
    const envelope = new GainNode(this.context, { gain: 0 })
    oscillator.frequency.setValueAtTime(from, start)
    oscillator.frequency.linearRampToValueAtTime(to, start + duration)
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(volume, start + duration * 0.2)
    envelope.gain.linearRampToValueAtTime(0, start + duration)
    oscillator.connect(envelope).connect(this.effects)
    oscillator.start(start)
    oscillator.stop(start + duration + 0.05)
  }

  private thud(frequency: number, duration: number): void {
    if (!this.context || this.volumes.effects === 0) return
    this.stayAwake()
    const now = this.context.currentTime
    const oscillator = new OscillatorNode(this.context, { type: 'triangle', frequency })
    const envelope = new GainNode(this.context, { gain: 0.3 })
    oscillator.frequency.exponentialRampToValueAtTime(frequency / 2.5, now + duration)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    oscillator.connect(envelope).connect(this.effects)
    oscillator.start(now)
    oscillator.stop(now + duration)
  }

  /**
   * Endless filtered noise. Each swell is a slow wave, in hertz: added together they never come back at the same moment.
   * Returns the gain that controls its volume.
   */
  private loop(buffer: AudioBuffer, filterOptions: BiquadFilterOptions, swells: number[] = [], sweep = 0): GainNode {
    const context = this.context!
    const source = new AudioBufferSourceNode(context, { buffer, loop: true })
    const filter = new BiquadFilterNode(context, filterOptions)
    const breath = new GainNode(context, { gain: swells.length > 0 ? 0.55 : 1 })
    const volume = new GainNode(context, { gain: 0 })
    source.connect(filter).connect(breath).connect(volume).connect(this.effects)
    source.start(0, Math.random() * buffer.duration)
    for (const frequency of swells) {
      const oscillator = new OscillatorNode(context, { frequency })
      oscillator.connect(new GainNode(context, { gain: 0.45 / swells.length })).connect(breath.gain)
      if (sweep > 0) oscillator.connect(new GainNode(context, { gain: sweep / swells.length })).connect(filter.frequency)
      oscillator.start()
    }
    return volume
  }
}
