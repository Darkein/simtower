import type { PlaceId } from '../data/places.ts'
import type { Weather } from '../render/placeView.ts'
import type { GameEvent } from '../sim/world.ts'

const LOOK_AHEAD_SECONDS = 0.6
const GULL_SECONDS = 9

interface Song {
  beatsPerMinute: number
  chordBeats: number
  /** Midi notes; the first one is the bass. */
  chords: number[][]
  /** One note per beat for each chord, 0 for a rest. */
  melody: number[][]
  /** Beats of the bass. */
  bass: number[]
  lead: OscillatorType
  swing: number
}

const SONGS: Record<PlaceId, Song> = {
  city: {
    beatsPerMinute: 76, chordBeats: 4, bass: [0, 1.5, 2.5], lead: 'sine', swing: 0.16,
    chords: [[50, 57, 60, 65, 69], [55, 59, 62, 65, 69], [48, 55, 59, 64, 67], [57, 60, 64, 67, 71]],
    melody: [[77, 0, 76, 72], [0, 74, 71, 0], [76, 0, 0, 79], [0, 76, 74, 72]],
  },
  sea: {
    beatsPerMinute: 96, chordBeats: 4, bass: [0, 1.5, 2, 3.5], lead: 'triangle', swing: 0,
    chords: [[53, 60, 64, 69, 72], [50, 57, 60, 65, 69], [55, 58, 62, 65, 70], [48, 58, 64, 67, 70]],
    melody: [[81, 0, 79, 77], [0, 74, 77, 0], [79, 77, 0, 74], [0, 72, 76, 0]],
  },
  mountain: {
    beatsPerMinute: 66, chordBeats: 3, bass: [0], lead: 'sine', swing: 0,
    chords: [[43, 55, 59, 62, 67], [52, 55, 59, 64, 67], [48, 55, 60, 64, 67], [50, 57, 62, 66, 69]],
    melody: [[83, 0, 86], [88, 86, 83], [84, 0, 79], [81, 78, 0]],
  },
}
const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12)

/** Everything is synthesized: no audio file. Starts at the first click, as browsers require. */
export class Sound {
  private context: AudioContext | undefined
  private music!: GainNode
  private effects!: GainNode
  private traffic!: GainNode
  private waves!: GainNode
  private wind!: GainNode
  private crowd!: GainNode
  private rain!: GainNode
  private nextChordAt = 0
  private chordIndex = 0
  private lastElevator = 0
  private lastGull = 0
  private place: PlaceId = 'city'
  private volumes = { music: 0, effects: 0 }

  start(): void {
    if (this.context) return
    const context = new AudioContext()
    this.context = context
    const gain = (value: number, output: AudioNode) => {
      const node = new GainNode(context, { gain: value })
      node.connect(output)
      return node
    }
    this.music = gain(0, context.destination)
    this.effects = gain(0, context.destination)
    this.traffic = this.noise('lowpass', 220, gain(0, this.effects))
    this.waves = this.noise('lowpass', 640, gain(0, this.effects), 0.11)
    this.wind = this.noise('bandpass', 340, gain(0, this.effects), 0.07)
    this.crowd = this.noise('bandpass', 520, gain(0, this.effects))
    this.rain = this.noise('highpass', 2600, gain(0, this.effects))
    this.nextChordAt = context.currentTime + 0.5
    this.setVolumes(this.volumes.music, this.volumes.effects)
    setInterval(() => this.scheduleMusic(), 200)
  }

  setVolumes(music: number, effects: number): void {
    this.volumes = { music, effects }
    if (!this.context) return
    this.music.gain.setTargetAtTime(music * 0.35, this.context.currentTime, 0.1)
    this.effects.gain.setTargetAtTime(effects, this.context.currentTime, 0.1)
  }

  /** `night` and `fill` go from 0 to 1. */
  setAmbience(place: PlaceId, night: number, fill: number, weather: Weather, isPaused: boolean): void {
    if (!this.context) return
    if (place !== this.place) {
      this.place = place
      this.chordIndex = 0
    }
    const now = this.context.currentTime
    const level = isPaused ? 0.3 : 1
    const windLevel = weather === 'storm' ? 0.5 : place === 'mountain' ? 0.14 : 0
    this.traffic.gain.setTargetAtTime(place === 'city' ? (0.16 - night * 0.09) * level : 0, now, 0.8)
    this.waves.gain.setTargetAtTime(place === 'sea' ? (0.11 + night * 0.04) * level : 0, now, 0.8)
    this.wind.gain.setTargetAtTime(windLevel * level, now, 1.5)
    this.crowd.gain.setTargetAtTime(fill * 0.09 * (1 - night * 0.7) * level, now, 0.8)
    this.rain.gain.setTargetAtTime(weather === 'rain' ? 0.035 * level : 0, now, 1.5)
    const isGullTime = place === 'sea' && night < 0.5 && !isPaused && now - this.lastGull > GULL_SECONDS
    if (!isGullTime) return
    this.lastGull = now + Math.random() * GULL_SECONDS
    ;[0, 0.22, 0.4].forEach((delay, index) => this.slide(1250 - index * 90, 820 - index * 60, delay, 0.17, 0.022))
  }

  play(event: GameEvent): void {
    switch (event.type) {
      case 'built':
        this.thud(110, 0.16)
        this.note(523, 0.05, 0.12, 'triangle')
        break
      case 'demolished':
        this.thud(70, 0.3)
        break
      case 'request':
        this.note(659, 0, 0.18, 'sine')
        this.note(880, 0.12, 0.25, 'sine')
        break
      case 'incident':
        this.note(392, 0, 0.16, 'square', 0.07)
        this.note(311, 0.18, 0.28, 'square', 0.07)
        break
      case 'success':
        ;[523, 659, 784].forEach((pitch, index) => this.note(pitch, index * 0.09, 0.25, 'triangle'))
        break
      case 'storm':
        this.slide(220, 330, 0, 0.9, 0.09)
        this.slide(330, 220, 0.9, 0.9, 0.09)
        break
      case 'finished':
        ;[392, 523, 659, 784, 1047, 784, 1047, 1319].forEach((pitch, index) => this.note(pitch, index * 0.16, 0.9, 'triangle', 0.2))
        break
      case 'star':
        ;[523, 659, 784, 1047, 1319].forEach((pitch, index) => this.note(pitch, index * 0.13, 0.6, 'triangle', 0.2))
        break
      case 'review':
        if (event.rating >= 4) this.note(1319, 0, 0.12, 'sine', 0.05)
        if (event.rating < 2.5) this.note(196, 0, 0.18, 'sawtooth', 0.03)
        break
    }
  }

  refuse(): void {
    this.note(160, 0, 0.12, 'square', 0.06)
  }

  elevatorArrives(): void {
    if (!this.context || this.context.currentTime - this.lastElevator < 2.5) return
    this.lastElevator = this.context.currentTime
    this.note(988, 0, 0.22, 'sine', 0.05)
    this.note(784, 0.14, 0.3, 'sine', 0.05)
  }

  private note(pitch: number, delay: number, duration: number, type: OscillatorType, volume = 0.14, output = this.effects): void {
    if (!this.context) return
    const start = this.context.currentTime + delay
    const oscillator = new OscillatorNode(this.context, { type, frequency: pitch })
    const envelope = new GainNode(this.context, { gain: 0 })
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(volume, start + 0.012)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    oscillator.connect(envelope).connect(output)
    oscillator.start(start)
    oscillator.stop(start + duration + 0.05)
  }

  private slide(from: number, to: number, delay: number, duration: number, volume: number): void {
    if (!this.context) return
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

  private thud(pitch: number, duration: number): void {
    if (!this.context) return
    const now = this.context.currentTime
    const oscillator = new OscillatorNode(this.context, { type: 'square', frequency: pitch })
    const envelope = new GainNode(this.context, { gain: 0.14 })
    oscillator.frequency.exponentialRampToValueAtTime(pitch / 2.5, now + duration)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    oscillator.connect(envelope).connect(this.effects)
    oscillator.start(now)
    oscillator.stop(now + duration)
  }

  /** Endless filtered noise, that comes and goes `swell` times per second. Returns the gain that controls its volume. */
  private noise(type: BiquadFilterType, cutoff: number, output: GainNode, swell = 0): GainNode {
    const context = this.context!
    const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
    const source = new AudioBufferSourceNode(context, { buffer, loop: true })
    const breath = new GainNode(context, { gain: swell > 0 ? 0.55 : 1 })
    source.connect(new BiquadFilterNode(context, { type, frequency: cutoff })).connect(breath).connect(output)
    source.start()
    if (swell > 0) {
      const oscillator = new OscillatorNode(context, { frequency: swell })
      oscillator.connect(new GainNode(context, { gain: 0.45 })).connect(breath.gain)
      oscillator.start()
    }
    return output
  }

  private scheduleMusic(): void {
    if (!this.context || this.volumes.music === 0) return
    const now = this.context.currentTime
    if (this.nextChordAt < now) this.nextChordAt = now + 0.1
    if (this.nextChordAt > now + LOOK_AHEAD_SECONDS) return
    const delay = this.nextChordAt - now
    const { beatsPerMinute, chordBeats, chords, melody, bass, lead, swing } = SONGS[this.place]
    const beatSeconds = 60 / beatsPerMinute
    const chord = chords[this.chordIndex % chords.length]
    const length = chordBeats * beatSeconds
    chord.slice(1).forEach((note, index) => this.pad(frequency(note), delay + index * 0.03, length))
    for (const beat of bass) this.note(frequency(chord[0] - 12), delay + beat * beatSeconds, 0.5, 'triangle', 0.3, this.music)
    const hasMelody = Math.floor(this.chordIndex / chords.length) % 3 !== 0
    if (hasMelody) {
      melody[this.chordIndex % melody.length].forEach((note, beat) => {
        if (note > 0) this.note(frequency(note), delay + (beat + (beat % 2) * swing) * beatSeconds, 0.9, lead, 0.16, this.music)
      })
    }
    this.chordIndex++
    this.nextChordAt += length
  }

  private pad(pitch: number, delay: number, duration: number): void {
    const context = this.context!
    const start = context.currentTime + delay
    const oscillator = new OscillatorNode(context, { type: 'triangle', frequency: pitch })
    const envelope = new GainNode(context, { gain: 0 })
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(0.07, start + 0.4)
    envelope.gain.linearRampToValueAtTime(0, start + duration)
    oscillator.connect(envelope).connect(this.music)
    oscillator.start(start)
    oscillator.stop(start + duration + 0.05)
  }
}
