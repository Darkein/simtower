import type { PlaceId } from '../data/places.ts'
import { Rng } from '../sim/rng.ts'
import type { Tone } from './instruments.ts'
import { SCORES, type Drums, type Score, type Section } from './scores.ts'

export type Layer = 'lead' | 'counter' | 'chords' | 'pad' | 'bass' | 'drums' | 'glints'

export interface Note {
  layer: Layer
  tone: Tone
  beat: number
  beats: number
  /** Midi number. */
  pitch: number
  /** 0 to 1. */
  velocity: number
  /** The note is played when the music is at least this dense, from 0 (always) to 1. */
  presence: number
  /** Human imprecision, in seconds. */
  lateness: number
}

export interface Bar {
  section: string
  chords: string
  beats: number
  /** Below 1 when the piece slows down to its end. */
  tempo: number
  notes: Note[]
}

const VOICE_RANGE = { low: 50, high: 73 }
const BASS_RANGE = { low: 34, high: 48 }
const HIGHEST_BASS = 57
const COUNTER_RANGE = { low: 57, high: 69 }
const GLINT_LOWEST = 79
const TRANSPOSITIONS = [0, -2, 1, 3, -1]
const MOST_HELD_BARS = 3
const FINAL_TEMPOS = [0.95, 0.87]

const PITCH_CLASSES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const ACCIDENTALS: Record<string, number> = { b: -1, '#': 1 }

/** Semitones above the root: the third first, then the four voices played by the chords. The bass has the root. */
const QUALITIES: Record<string, { third: number; fifth: number; voices: number[] }> = {
  '': { third: 4, fifth: 7, voices: [0, 4, 7, 12] },
  add9: { third: 4, fifth: 7, voices: [0, 2, 4, 7] },
  sus4: { third: 5, fifth: 7, voices: [0, 5, 7, 12] },
  '69': { third: 4, fifth: 7, voices: [2, 4, 7, 9] },
  maj7: { third: 4, fifth: 7, voices: [0, 4, 7, 11] },
  maj9: { third: 4, fifth: 7, voices: [2, 4, 7, 11] },
  m: { third: 3, fifth: 7, voices: [0, 3, 7, 12] },
  madd9: { third: 3, fifth: 7, voices: [0, 2, 3, 7] },
  m6: { third: 3, fifth: 7, voices: [0, 3, 7, 9] },
  m7: { third: 3, fifth: 7, voices: [0, 3, 7, 10] },
  m9: { third: 3, fifth: 7, voices: [2, 3, 7, 10] },
  m7b5: { third: 3, fifth: 6, voices: [0, 3, 6, 10] },
  '7': { third: 4, fifth: 7, voices: [0, 4, 7, 10] },
  '9': { third: 4, fifth: 7, voices: [2, 4, 7, 10] },
  '13': { third: 4, fifth: 7, voices: [2, 4, 9, 10] },
  '9sus': { third: 5, fifth: 7, voices: [2, 5, 7, 10] },
  '7b9': { third: 4, fifth: 7, voices: [1, 4, 7, 10] },
}

export interface Chord {
  root: number
  bass: number
  third: number
  fifth: number
  voices: number[]
}

const pitchClass = (name: string) => (PITCH_CLASSES[name[0]] + (ACCIDENTALS[name[1]] ?? 0) + 12) % 12

export function readChord(symbol: string, transposition = 0): Chord {
  const [, rootName, qualityName, , bassName] = /^([A-G][b#]?)([^/]*)(\/(.+))?$/.exec(symbol)!
  const quality = QUALITIES[qualityName]
  if (!quality) throw new Error(`Unknown chord: ${symbol}`)
  const root = (pitchClass(rootName) + transposition + 12) % 12
  return { root, bass: bassName ? (pitchClass(bassName) + transposition + 12) % 12 : root, ...quality }
}

export interface MelodyNote {
  beat: number
  beats: number
  pitch: number
}

export function readMelody(text: string, transposition = 0): MelodyNote[] {
  const notes: MelodyNote[] = []
  let beat = 0
  for (const token of text.trim().split(/\s+/)) {
    const [name, length] = token.split(':')
    if (name !== '-') {
      const octave = Number(name.at(-1))
      notes.push({ beat, beats: Number(length), pitch: 12 * (octave + 1) + pitchClass(name) + transposition })
    }
    beat += Number(length)
  }
  return notes
}

export const barsOf = (section: Section) => section.bars.trim().split('\n').map((line) => {
  const [chords, melody] = line.split('|')
  return { chords: chords.trim(), melody: melody.trim() }
})

/** Leaps cost more than the same distance made of small steps. */
const moveCost = (voices: number[], previous: number[]) => voices.reduce((sum, voice, index) => sum + Math.abs(voice - previous[index]) ** 1.8, 0)

/** Pairs of voices that move together at the distance of a fifth or an octave: they stop being heard as two voices. */
function parallelCount(voices: number[], previous: number[]): number {
  let count = 0
  for (let low = 0; low < voices.length; low++) {
    for (let high = low + 1; high < voices.length; high++) {
      const distance = voices[high] - voices[low]
      const isHollow = distance % 12 === 0 || distance % 12 === 7
      if (isHollow && voices[low] !== previous[low] && previous[high] - previous[low] === distance) count++
    }
  }
  return count
}

/** Where to play the four voices so that each one moves as little as possible. */
export function voiceChord(chord: Chord, previous: number[] | undefined): number[] {
  const center = (VOICE_RANGE.low + VOICE_RANGE.high) / 2
  let candidates: number[][] = [[]]
  for (const interval of chord.voices) {
    const places: number[] = []
    for (let pitch = VOICE_RANGE.low; pitch <= VOICE_RANGE.high; pitch++) if ((pitch - chord.root - interval + 24) % 12 === 0) places.push(pitch)
    candidates = candidates.flatMap((voices) => places.map((pitch) => [...voices, pitch]))
  }
  let best: number[] = []
  let bestCost = Infinity
  for (const candidate of candidates) {
    const voices = candidate.toSorted((a, b) => a - b)
    const isMuddy = voices[1] - voices[0] < 3 || voices[2] - voices[1] < 1 || voices[3] - voices[2] < 2
    if (isMuddy) continue
    const average = voices.reduce((sum, voice) => sum + voice, 0) / voices.length
    const move = previous ? moveCost(voices, previous) + parallelCount(voices, previous) * 3 : 0
    const cost = move + Math.abs(average - center) * 0.7
    if (cost < bestCost) {
      best = voices
      bestCost = cost
    }
  }
  return best
}

function nearest(pitchClassWanted: number, target: number, range: { low: number; high: number }): number {
  let best = 0
  for (let pitch = range.low; pitch <= range.high; pitch++) {
    if ((pitch - pitchClassWanted + 144) % 12 === 0 && (best === 0 || Math.abs(pitch - target) < Math.abs(best - target))) best = pitch
  }
  return best
}

/** Writes one performance bar after bar. Two seeds never give the same accompaniment. */
class Performer {
  readonly bars: Bar[] = []
  private readonly rng: Rng
  private readonly score: Score
  private readonly transposition: number
  private voices: number[] | undefined
  private bass = 41
  private counter = 63
  private readonly lastChoices = new Map<unknown[], number>()
  /** Voices still held by the strings. */
  private held = new Map<number, Note>()

  constructor(score: Score, seed: number, transposition: number) {
    this.score = score
    this.transposition = transposition
    this.rng = new Rng(Math.imul(seed + 1, 0x9e3779b1) >>> 0)
    for (let warmUp = 0; warmUp < 4; warmUp++) this.rng.next()
  }

  private random(): number {
    return this.rng.next() / 2 ** 32
  }

  /** Never the same pattern twice in a row. */
  private pick<Item>(items: Item[]): Item {
    let choice = this.rng.between(0, items.length - 1)
    if (choice === this.lastChoices.get(items)) choice = (choice + 1) % items.length
    this.lastChoices.set(items, choice)
    return items[choice]
  }

  private add(bar: Bar, note: Omit<Note, 'lateness'>, maxLateness = 0.014): Note {
    const isOffBeat = note.beat % 1 === 0.5
    const played: Note = {
      ...note,
      beat: note.beat + (isOffBeat ? this.score.swing : 0),
      velocity: note.velocity * (0.86 + this.random() * 0.28),
      lateness: this.random() * maxLateness,
    }
    bar.notes.push(played)
    return played
  }

  playSection(name: string, nextSection: Section | undefined): void {
    const section = this.score.sections[name]
    const lines = barsOf(section)
    lines.forEach(({ chords, melody }, index) => {
      const bar: Bar = { section: name, chords, beats: this.score.beatsPerBar, tempo: 1, notes: [] }
      const nextLine = lines[index + 1] ?? (nextSection ? barsOf(nextSection)[0] : undefined)
      const symbols = chords.split(' ')
      const nextRoot = nextLine && readChord(nextLine.chords.split(' ')[0], this.transposition).bass
      const leadNotes = readMelody(melody, this.transposition)
      this.playLead(bar, section, leadNotes, index)
      symbols.forEach((symbol, position) => {
        const length = bar.beats / symbols.length
        this.playChord(bar, section, readChord(symbol, this.transposition), { from: position * length, length }, leadNotes)
      })
      this.playBass(bar, section, symbols.map((symbol) => readChord(symbol, this.transposition)), nextRoot)
      if (section.drums) this.playDrums(bar, section.drums, index)
      this.bars.push(bar)
    })
  }

  private playLead(bar: Bar, section: Section, notes: MelodyNote[], index: number): void {
    const isSecondaryPhrase = section.hasCounter && Math.floor(index / 4) % 2 === 1
    for (const { beat, beats, pitch } of notes) {
      const accent = beat === 0 || beats >= 1.5 ? 0.85 : 0.68
      this.add(bar, { layer: 'lead', tone: section.lead, beat, beats, pitch, velocity: accent, presence: isSecondaryPhrase ? 0.35 : 0.1 }, 0.025)
    }
  }

  private playChord(bar: Bar, section: Section, chord: Chord, span: { from: number; length: number }, leadNotes: MelodyNote[]): void {
    const voices = voiceChord(chord, this.voices)
    this.voices = voices
    this.holdStrings(bar, voices, span)
    for (const [beat, hitVoices, beats] of this.pick(section.chordHits)) {
      if (beat >= span.length) continue
      const isFirst = beat === 0
      for (const voice of hitVoices) {
        this.add(bar, {
          layer: 'chords', tone: this.score.chordTone, beat: span.from + beat, beats: Math.min(beats, span.length - beat),
          pitch: voices[Number(voice)], velocity: isFirst ? 0.75 : 0.6, presence: isFirst ? 0.1 : beat % 1 === 0 ? 0.3 : 0.45,
        })
      }
    }
    if (section.hasCounter) this.playCounter(bar, chord, span, leadNotes)
    if (section.hasGlints && this.random() < 0.6) this.playGlint(bar, voices, span)
  }

  /** A voice that two chords share is held, not played again. */
  private holdStrings(bar: Bar, voices: number[], span: { from: number; length: number }): void {
    const held = new Map<number, Note>()
    for (const pitch of voices) {
      const note = this.held.get(pitch)
      if (note && note.beats + span.length <= MOST_HELD_BARS * bar.beats) {
        note.beats += span.length
        held.set(pitch, note)
      } else {
        held.set(pitch, this.add(bar, { layer: 'pad', tone: 'strings', beat: span.from, beats: span.length, pitch, velocity: 0.7, presence: 0 }))
      }
    }
    this.held = held
  }

  /** The closest note of the chord that moves and does not rub against the melody. */
  private playCounter(bar: Bar, chord: Chord, span: { from: number; length: number }, leadNotes: MelodyNote[]): void {
    const melody = leadNotes.filter(({ beat, beats }) => beat < span.from + span.length && beat + beats > span.from)
    const pitches = chord.voices
      .map((interval) => nearest((chord.root + interval) % 12, this.counter, COUNTER_RANGE))
      .filter((pitch) => melody.every((note) => Math.abs(note.pitch - pitch) > 2))
      .toSorted((a, b) => Math.abs(a - this.counter) - Math.abs(b - this.counter))
    const pitch = pitches.find((candidate) => candidate !== this.counter) ?? pitches[0]
    if (pitch === undefined) return
    this.counter = pitch
    this.add(bar, { layer: 'counter', tone: 'cello', beat: span.from, beats: span.length, pitch, velocity: 0.7, presence: 0.5 })
  }

  private playGlint(bar: Bar, voices: number[], span: { from: number; length: number }): void {
    let pitch = voices[this.rng.between(0, 3)]
    while (pitch < GLINT_LOWEST) pitch += 12
    const beat = span.from + this.rng.between(1, Math.floor(span.length * 2) - 1) / 2
    this.add(bar, { layer: 'glints', tone: 'celesta', beat, beats: 2, pitch, velocity: 0.5, presence: 0.15 }, 0.04)
  }

  private playBass(bar: Bar, section: Section, chords: Chord[], nextRoot: number | undefined): void {
    const length = bar.beats / chords.length
    chords.forEach((chord, position) => {
      const root = nearest(chord.bass, this.bass, BASS_RANGE)
      const from = position * length
      const next = chords[position + 1]?.bass ?? nextRoot
      for (const [beat, degree, beats] of this.pick(section.bassHits)) {
        if (beat >= length) continue
        let pitch = root
        if (degree === '3') pitch = nearest((chord.root + chord.third) % 12, root + 3, { low: root, high: root + 11 })
        if (degree === '5') pitch = nearest((chord.root + chord.fifth) % 12, root, { low: BASS_RANGE.low - 3, high: root + 11 })
        if (degree === '8') pitch = root + 12 <= HIGHEST_BASS ? root + 12 : root
        if (degree === 'N' && next !== undefined) {
          const goal = nearest(next, root, BASS_RANGE)
          pitch = goal > root ? goal - (this.random() < 0.5 ? 1 : 2) : goal + (this.random() < 0.5 ? 1 : 2)
        }
        const isFirst = beat === 0
        this.add(bar, {
          layer: 'bass', tone: 'bass', beat: from + beat, beats: Math.min(beats, length - beat), pitch,
          velocity: isFirst ? 0.85 : 0.65, presence: isFirst ? 0 : beat % 1 === 0 ? 0.3 : 0.5,
        })
      }
      this.bass = root
    })
  }

  private playDrums(bar: Bar, drums: Drums, index: number): void {
    const hit = (tone: Tone, beat: number, velocity: number, presence: number) =>
      this.add(bar, { layer: 'drums', tone, beat, beats: 0.5, pitch: 72, velocity, presence })
    if (drums === 'brushes') {
      for (const beat of [1, 3]) hit('brush', beat, 0.7, 0.4)
      for (const beat of [0, 1.5, 2, 3.5]) if (this.random() < 0.6) hit('brush', beat, 0.32, 0.6)
      return
    }
    if (drums === 'frame') {
      // A slow pulse over two bars: the middle of the drum, then the rim that answers.
      hit('drum', 0, 0.75, 0.3)
      if (index % 2 === 1 && this.random() < 0.75) hit('drum', 2.5, 0.45, 0.5)
      hit('rim', 3, 0.6, 0.45)
      for (const beat of index % 2 === 0 ? [1.5] : [1, 1.5]) if (this.random() < 0.7) hit('rim', beat, 0.4, 0.55)
      for (const beat of [0.5, 2, 3.5]) if (this.random() < 0.3) hit('rim', beat, 0.2, 0.65)
      return
    }
    if (drums === 'tambourine') {
      // Six quick beats in two halves: the skin, then the rim that answers. The jingles run in between.
      hit('drum', 0, 0.65, 0.3)
      hit('rim', 3, 0.5, 0.45)
      for (const beat of index % 2 === 0 ? [2, 5] : [2, 4, 5]) if (this.random() < 0.7) hit('shaker', beat, 0.45, 0.55)
      return
    }
    for (let beat = 0; beat < bar.beats; beat += 0.5) if (this.random() < 0.85) hit('shaker', beat, beat % 2 === 1 ? 0.65 : 0.35, beat % 1 === 0 ? 0.45 : 0.55)
    for (const beat of index % 2 === 0 ? [0, 1.5, 3] : [1, 2.5]) if (this.random() < 0.8) hit('wood', beat, 0.4, 0.65)
  }
}

/** The whole piece of a place. `performance` counts the pieces already played: order, key and accompaniment change with it. */
export function compose(place: PlaceId, performance: number): Bar[] {
  const score = SCORES[place]
  const form = score.forms[performance % score.forms.length]
  const performer = new Performer(score, performance, TRANSPOSITIONS[performance % TRANSPOSITIONS.length])
  form.forEach((name, index) => performer.playSection(name, score.sections[form[index + 1]]))
  const { bars } = performer
  FINAL_TEMPOS.forEach((tempo, index) => (bars[bars.length - FINAL_TEMPOS.length + index].tempo = tempo))
  return bars
}

export function secondsOf(bars: Bar[], beatsPerMinute: number): number {
  return bars.reduce((sum, { beats, tempo }) => sum + (beats * 60) / (beatsPerMinute * tempo), 0)
}
