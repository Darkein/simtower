import type { PlaceId } from '../data/places.ts'
import type { Tone } from './instruments.ts'

/** Start in beats, voices of the chord from low to high, length in beats. */
type ChordHit = [beat: number, voices: string, beats: number]
/** R root, 3 third, 5 fifth, 8 octave, N the step that leads to the next bass note. */
type BassHit = [beat: number, degree: 'R' | '3' | '5' | '8' | 'N', beats: number]

export type Drums = 'brushes' | 'shaker' | 'frame' | 'tambourine'

export interface Section {
  /** One line per bar: the chords, then the melody as `note:beats`, `-` for a rest. */
  bars: string
  lead: Tone
  chordHits: ChordHit[][]
  bassHits: BassHit[][]
  drums?: Drums
  /** A slow inner voice that answers the melody. */
  hasCounter?: boolean
  /** A few high, distant notes of the chord. */
  hasGlints?: boolean
}

export interface Score {
  beatsPerMinute: number
  beatsPerBar: number
  /** Part of a beat by which the off-beats come late. */
  swing: number
  chordTone: Tone
  /** Evens out the loudness between places. */
  level: number
  sections: Record<string, Section>
  /** Orders of the sections. Each performance takes the next one. */
  forms: string[][]
}

const LOUNGE_CHORDS: ChordHit[][] = [
  [[0, '0123', 1.8], [2.5, '123', 1.2]],
  [[0, '0123', 1.4], [1.5, '123', 2]],
  [[0, '01', 2], [1, '23', 2.5]],
  [[0.5, '0123', 1.5], [3, '12', 0.8]],
  [[0, '0123', 3.2]],
]
const LOUNGE_ARPEGGIOS: ChordHit[][] = [
  [[0, '0', 2], [0.5, '1', 2], [1, '2', 2], [1.5, '3', 2], [3, '2', 1]],
  [[0, '03', 1.5], [1, '1', 1], [1.5, '2', 1.5], [2.5, '3', 1.5]],
  [[0, '01', 2], [1.5, '3', 1], [2, '2', 1], [2.5, '1', 1.5]],
  [[0, '0123', 1], [2, '1', 1], [2.5, '2', 1], [3, '3', 1]],
]
const LOUNGE_BASS: BassHit[][] = [
  [[0, 'R', 1.8], [2, '5', 1.5]],
  [[0, 'R', 1.5], [1.5, '5', 1], [3, 'N', 0.9]],
  [[0, 'R', 2.8], [3.5, 'N', 0.5]],
  [[0, 'R', 1.4], [2, '3', 0.9], [3, 'N', 0.9]],
]
const LOUNGE_WALK: BassHit[][] = [
  [[0, 'R', 0.9], [1, '3', 0.9], [2, '5', 0.9], [3, 'N', 0.9]],
  [[0, 'R', 0.9], [1, '5', 0.9], [2, '8', 0.9], [3, 'N', 0.9]],
  [[0, 'R', 1.4], [1.5, '8', 0.4], [2, '5', 0.9], [3, 'N', 0.9]],
  [[0, 'R', 1.8], [2, '3', 0.9], [3, '5', 0.9]],
]
const HELD_BASS: BassHit[][] = [
  [[0, 'R', 3.6]],
  [[0, 'R', 2.4], [2.5, '5', 1.2]],
  [[0, 'R', 3]],
]

const SHORE_CHORDS: ChordHit[][] = [
  [[0, '012', 1], [1.5, '123', 0.8], [3, '123', 0.8]],
  [[0.5, '123', 1], [2, '012', 0.8], [3.5, '123', 0.5]],
  [[0, '0123', 1.3], [2.5, '123', 1.3]],
  [[1, '123', 0.8], [2.5, '012', 1.2]],
]
const SHORE_ARPEGGIOS: ChordHit[][] = [
  [[0, '0', 2], [0.5, '1', 2], [1, '2', 2], [1.5, '3', 2], [2.5, '2', 1.5], [3, '1', 1]],
  [[0, '0', 2], [0.5, '2', 2], [1.5, '3', 2], [2, '1', 2], [3, '2', 1]],
  [[0, '01', 2], [1, '3', 2], [2, '2', 2], [3, '1', 1], [3.5, '2', 0.5]],
  [[0, '1', 2], [1, '2', 2], [1.5, '3', 1.5], [2.5, '0', 1.5], [3.5, '2', 0.5]],
]
const SHORE_BASS: BassHit[][] = [
  [[0, 'R', 1.4], [1.5, '5', 0.5], [2, '5', 1.4], [3.5, 'N', 0.5]],
  [[0, 'R', 1.4], [2, '5', 1.8]],
  [[0, 'R', 1.4], [1.5, 'R', 0.4], [2, '8', 1], [3.5, 'N', 0.5]],
  [[0, 'R', 1.8], [2, '3', 1], [3, 'N', 0.9]],
]

const VALLEY_CHORDS: ChordHit[][] = [
  [[0, '0', 2.5], [1, '12', 1.8], [2, '3', 1]],
  [[0, '01', 2.8], [1.5, '2', 1.5], [2, '3', 1]],
  [[0, '0123', 2.8]],
  [[0, '02', 2.8], [1, '1', 1], [2, '3', 1]],
]
const VALLEY_ARPEGGIOS: ChordHit[][] = [
  [[0, '0', 2], [0.5, '1', 2], [1, '2', 2], [1.5, '3', 1.5], [2, '2', 1], [2.5, '1', 0.5]],
  [[0, '0', 2], [0.5, '2', 2], [1, '1', 2], [1.5, '3', 1.5], [2.5, '2', 0.5]],
  [[0, '1', 2], [0.5, '2', 2], [1, '3', 2], [2, '0', 1], [2.5, '2', 0.5]],
  [[0, '03', 2], [1, '1', 1.5], [1.5, '2', 1.5], [2, '3', 1]],
]
const VALLEY_BASS: BassHit[][] = [
  [[0, 'R', 2.8]],
  [[0, 'R', 1.9], [2, '5', 0.9]],
  [[0, 'R', 1.9], [2, 'N', 0.9]],
]
const VALLEY_WALK: BassHit[][] = [
  [[0, 'R', 0.9], [1, '5', 0.9], [2, '8', 0.9]],
  [[0, 'R', 1.9], [2, 'N', 0.9]],
  [[0, 'R', 0.9], [1, '3', 0.9], [2, '5', 0.9]],
  [[0, 'R', 1.4], [1.5, '5', 1.3]],
]

const DUNE_CHORDS: ChordHit[][] = [
  [[0, '02', 2.5], [2, '13', 1.8]],
  [[0, '0', 3], [1.5, '12', 2], [3, '3', 1]],
  [[0, '012', 3.4]],
  [[0, '01', 3], [2.5, '23', 1.4]],
]
const DUNE_ARPEGGIOS: ChordHit[][] = [
  [[0, '0', 3], [1, '1', 2.5], [1.5, '2', 2], [2.5, '3', 1.5]],
  [[0, '0', 3], [0.5, '2', 2.5], [1.5, '1', 2], [3, '2', 1]],
  [[0, '02', 2.5], [1.5, '3', 1.5], [2, '1', 2], [3.5, '2', 0.5]],
  [[0, '1', 3], [1, '2', 2.5], [2, '3', 2], [2.5, '0', 1.5]],
]
const DUNE_BASS: BassHit[][] = [
  [[0, 'R', 2.3], [2.5, '5', 1.4]],
  [[0, 'R', 3.6]],
  [[0, 'R', 1.4], [1.5, 'R', 0.9], [3, '5', 0.9]],
  [[0, 'R', 2.4], [3, 'N', 0.9]],
]

/** Six quick beats in a bar, as a boat that rocks. */
const PIAZZA_CHORDS: ChordHit[][] = [
  [[0, '0', 5], [1, '12', 2], [2, '3', 1], [4, '12', 1.5]],
  [[0, '01', 5], [2, '23', 1], [3, '1', 2], [5, '2', 1]],
  [[0, '012', 2.5], [2, '3', 1], [3, '12', 2.5]],
  [[0, '0', 5], [1, '1', 2], [2, '23', 3.5]],
]
const PIAZZA_ARPEGGIOS: ChordHit[][] = [
  [[0, '0', 5], [1, '1', 3], [2, '2', 3], [3, '3', 3], [4, '2', 2], [5, '1', 1]],
  [[0, '0', 5], [1, '2', 3], [2, '1', 3], [3, '3', 3], [5, '2', 1]],
  [[0, '01', 5], [1, '2', 2], [2, '3', 3], [4, '2', 2]],
  [[0, '0', 5], [2, '1', 3], [3, '2', 3], [4, '3', 2]],
]
const PIAZZA_BASS: BassHit[][] = [
  [[0, 'R', 2.8], [3, '5', 2.6]],
  [[0, 'R', 5.4]],
  [[0, 'R', 2.8], [3, '5', 1.8], [5, 'N', 0.9]],
  [[0, 'R', 2.8], [3, '3', 1.8], [5, 'N', 0.9]],
]
const PIAZZA_HELD_BASS: BassHit[][] = [
  [[0, 'R', 5.5]],
  [[0, 'R', 3.8], [4, '5', 1.6]],
  [[0, 'R', 4.5]],
]
const PIAZZA_STEPS: BassHit[][] = [
  [[0, 'R', 1.6], [2, 'R', 0.7], [3, '5', 1.6], [5, 'N', 0.8]],
  [[0, 'R', 1.6], [3, '8', 1.6]],
  [[0, 'R', 1.6], [3, '5', 1.6], [5, '5', 0.7]],
]

/** F major, a hotel lounge late in the evening. The bridge goes to D flat. */
const CITY: Score = {
  beatsPerMinute: 82, beatsPerBar: 4, swing: 0.13, chordTone: 'epiano', level: 1,
  forms: [
    ['intro', 'theme', 'rest', 'variation', 'bridge', 'reprise'],
    ['intro', 'variation', 'theme', 'bridge', 'rest', 'reprise'],
    ['rest', 'theme', 'bridge', 'variation', 'intro', 'reprise'],
  ],
  sections: {
    intro: {
      lead: 'vibes', chordHits: LOUNGE_CHORDS, bassHits: HELD_BASS, hasGlints: true,
      bars: `
        Fmaj9     | -:4
        Dm9       | -:4
        Bbmaj9    | -:2 C5:.5 D5:.5 C5:1
        C9sus     | -:4
        Am7 Dm9   | -:.5 C5:.5 E5:1 A4:2
        Gm9 C13   | -:4`,
    },
    theme: {
      lead: 'vibes', chordHits: LOUNGE_CHORDS, bassHits: LOUNGE_BASS, drums: 'brushes',
      bars: `
        Fmaj9     | -:.5 C5:.5 D5:.5 C5:1 A4:1.5
        Dm9       | G4:1 A4:3
        Bbmaj9    | -:.5 C5:.5 D5:.5 F5:1 D5:1.5
        C13       | E5:1 D5:.5 A4:2.5
        Am7       | -:.5 C5:.5 E5:.5 D5:1 C5:1.5
        D9        | A4:1 C5:1 -:2
        Gm7       | Bb4:1 A4:.5 G4:1 D5:1.5
        C13       | C5:1 A4:3
        Fmaj9     | -:.5 C5:.5 D5:.5 C5:1 G5:1.5
        Cm7 F13   | F5:1 Eb5:1 D5:2
        Bbmaj9    | -:.5 D5:.5 F5:1 D5:.5 C5:1.5
        Bbm6      | Db5:1 C5:1 Bb4:2
        Am7       | -:1 C5:1 E5:1 C5:1
        D7b9      | Eb5:1 D5:1 C5:1 A4:1
        Gm7 C9sus | Bb4:1.5 D5:.5 C5:1 Bb4:1
        F69       | A4:3 -:1`,
    },
    variation: {
      lead: 'flute', chordHits: LOUNGE_ARPEGGIOS, bassHits: LOUNGE_WALK, drums: 'brushes', hasCounter: true,
      bars: `
        Dm9       | -:1 A4:.5 C5:.5 D5:1 E5:1
        G13       | D5:.5 B4:.5 A4:1 G4:2
        Gm9       | -:1 G4:.5 Bb4:.5 C5:.5 D5:1.5
        C13       | E5:.5 D5:.5 C5:.5 A4:2.5
        Fmaj9     | -:.5 C5:.5 D5:.5 C5:.5 A4:.5 C5:1.5
        Bbmaj9    | D5:1.5 F5:.5 A5:2
        Em7b5     | G5:1 E5:.5 D5:.5 Bb4:2
        A7        | C#5:1.5 E5:.5 A4:2
        Dm7       | F5:1 E5:.5 D5:.5 A4:2
        Bbm6      | G4:1 Bb4:1 Db5:2
        Am7 Dm9   | C5:1 E5:.5 D5:.5 C5:1 A4:1
        Gm7 C9    | Bb4:1 A4:1 G4:2`,
    },
    bridge: {
      lead: 'vibes', chordHits: LOUNGE_CHORDS, bassHits: HELD_BASS, hasCounter: true,
      bars: `
        Dbmaj9    | F5:3 Eb5:1
        Bbm7      | Db5:2 C5:2
        Ebm7      | -:1 Gb5:1 F5:1 Db5:1
        Ab13      | C5:3 Bb4:1
        Dbmaj9    | Ab4:1 C5:1 Eb5:2
        Gbmaj9    | F5:1.5 Db5:.5 Bb4:2
        Gm7b5     | Bb4:1 Db5:1 F5:2
        C7b9      | E5:2 Db5:1 C5:1`,
    },
    rest: {
      lead: 'vibes', chordHits: LOUNGE_ARPEGGIOS, bassHits: HELD_BASS, hasGlints: true,
      bars: `
        Fmaj9     | -:4
        Am7       | -:4
        Bbmaj9    | -:4
        C9sus     | -:4`,
    },
    reprise: {
      lead: 'vibes', chordHits: LOUNGE_CHORDS, bassHits: LOUNGE_BASS, hasCounter: true,
      bars: `
        Fmaj9     | -:.5 C5:.5 D5:.5 C5:1 A4:1.5
        Am7 D9    | G4:.5 A4:1.5 -:2
        Bbmaj9    | -:.5 C5:.5 D5:.5 F5:1 A5:1.5
        Bbm6      | G5:1 F5:.5 Db5:2.5
        Am7       | -:.5 C5:.5 E5:.5 D5:1 C5:1.5
        Gm7 C13   | Bb4:1 A4:1 G4:1 E4:1
        Fmaj9     | A4:1.5 C5:.5 G4:2
        F69       | -:4`,
    },
  },
}

/** D major, a slow bossa that rocks like the tide. The bridge goes to F. */
const SEA: Score = {
  beatsPerMinute: 88, beatsPerBar: 4, swing: 0, chordTone: 'guitar', level: 1,
  forms: [
    ['intro', 'theme', 'rest', 'variation', 'bridge', 'reprise'],
    ['rest', 'variation', 'theme', 'bridge', 'intro', 'reprise'],
    ['intro', 'theme', 'bridge', 'variation', 'rest', 'reprise'],
  ],
  sections: {
    intro: {
      lead: 'marimba', chordHits: SHORE_ARPEGGIOS, bassHits: HELD_BASS, hasGlints: true,
      bars: `
        Dmaj9     | -:4
        Gmaj9     | -:4
        Dmaj9/F#  | -:2 A4:.5 C#5:.5 E5:1
        Em9       | -:4
        Gmaj9     | -:4
        A9sus     | -:2 B4:.5 D5:.5 E5:1
        Bm9       | -:4
        A9sus     | -:4`,
    },
    theme: {
      lead: 'flute', chordHits: SHORE_CHORDS, bassHits: SHORE_BASS, drums: 'shaker',
      bars: `
        Dmaj9     | F#5:1.5 E5:.5 A4:2
        Bm9       | -:1 C#5:.5 D5:.5 F#5:2
        Gmaj9     | E5:1.5 D5:.5 B4:2
        A9sus     | -:1 B4:.5 D5:.5 E5:2
        Dmaj9     | F#5:1.5 E5:.5 C#5:1 A4:1
        F#m7      | -:1 A4:.5 C#5:.5 E5:2
        Em7       | G5:1.5 F#5:.5 D5:2
        A13       | C#5:2.5 B4:.5 -:1
        Dmaj9     | F#5:1.5 E5:.5 A5:2
        B9        | -:.5 F#5:.5 A5:1 F#5:.5 D#5:1.5
        Em7       | E5:1.5 F#5:.5 G5:2
        Gm6       | -:1 E5:.5 D5:.5 Bb4:2
        Dmaj9/F#  | A4:1 C#5:1 E5:2
        Bm9       | F#5:1 D5:.5 C#5:.5 B4:2
        Em7 A9sus | G4:1 B4:1 D5:1 E5:1
        D69       | F#5:3 -:1`,
    },
    variation: {
      lead: 'guitar', chordHits: SHORE_ARPEGGIOS, bassHits: SHORE_BASS, drums: 'shaker', hasCounter: true,
      bars: `
        Bm9       | -:.5 D5:.5 F#5:1 E5:.5 D5:.5 C#5:1
        E9        | B4:1.5 D5:.5 G#4:2
        Em7       | -:.5 E5:.5 G5:1 F#5:.5 E5:.5 D5:1
        A13       | C#5:1.5 E5:.5 F#5:2
        Dmaj9     | A5:1.5 F#5:.5 E5:1 C#5:1
        Gmaj9     | B4:.5 D5:.5 F#5:3
        C#m7b5    | E5:1 G5:1 F#5:.5 E5:1.5
        F#7       | C#5:1 A#4:1 E5:2
        Bm7       | D5:1.5 C#5:.5 B4:1 F#4:1
        Bbmaj9    | D5:1.5 C5:.5 A4:2
        Em9       | G4:.5 B4:.5 D5:1 F#5:2
        A9sus     | E5:2 -:2`,
    },
    bridge: {
      lead: 'marimba', chordHits: SHORE_CHORDS, bassHits: HELD_BASS, hasCounter: true,
      bars: `
        Fmaj9     | A4:2 C5:1 G5:1
        Dm7       | F5:2 E5:1 C5:1
        Bbmaj9    | D5:2 F5:1 A5:1
        C13       | G5:2 E5:1 D5:1
        Am7       | C5:1 E5:1 G5:2
        Dm7       | F5:1.5 E5:.5 A4:2
        Gm7       | Bb4:1 D5:1 A5:2
        A9sus A9  | E5:2 C#5:2`,
    },
    rest: {
      lead: 'marimba', chordHits: SHORE_ARPEGGIOS, bassHits: HELD_BASS, hasGlints: true,
      bars: `
        Dmaj9     | -:4
        Bm9       | -:4
        Gmaj9     | -:4
        A9sus     | -:4`,
    },
    reprise: {
      lead: 'flute', chordHits: SHORE_ARPEGGIOS, bassHits: SHORE_BASS, hasCounter: true,
      bars: `
        Dmaj9     | F#5:1.5 E5:.5 A4:2
        Bm9       | -:1 C#5:.5 D5:.5 A5:2
        Gmaj9     | F#5:1 E5:.5 D5:.5 B4:2
        Gm6       | -:1 Bb4:.5 D5:.5 E5:2
        Dmaj9/F#  | F#5:1 A5:1 E5:2
        Em9 A13   | D5:1 B4:1 C#5:2
        Dmaj9     | A4:4
        D69       | -:4`,
    },
  },
}

/** G major in three, a music box and a flute above the snow. The bridge goes to E flat. */
const MOUNTAIN: Score = {
  beatsPerMinute: 68, beatsPerBar: 3, swing: 0, chordTone: 'harp', level: 1,
  forms: [
    ['intro', 'theme', 'rest', 'variation', 'bridge', 'reprise'],
    ['rest', 'variation', 'intro', 'theme', 'bridge', 'reprise'],
    ['intro', 'theme', 'bridge', 'rest', 'variation', 'reprise'],
  ],
  sections: {
    intro: {
      lead: 'celesta', chordHits: VALLEY_CHORDS, bassHits: VALLEY_BASS, hasGlints: true,
      bars: `
        Gadd9     | -:3
        Cmaj7     | -:3
        Gadd9/B   | -:1 D5:1 G5:1
        Cmaj7     | -:3
        Em7       | -:3
        Bm7       | -:1 D5:1 F#5:1
        Cmaj9     | -:3
        Dsus4     | -:3`,
    },
    theme: {
      lead: 'celesta', chordHits: VALLEY_CHORDS, bassHits: VALLEY_BASS,
      bars: `
        Gadd9     | D5:1 G5:1.5 A5:.5
        Em7       | B5:2 G5:1
        Cmaj7     | E5:1 G5:1.5 D5:.5
        Gadd9/B   | D5:3
        Am7       | C5:1 E5:1.5 G5:.5
        D         | F#5:2 D5:1
        Em7       | E5:1 B4:1 D5:1
        D/F#      | A4:3
        Gadd9     | D5:1 G5:1.5 A5:.5
        Bm7       | B5:1.5 A5:.5 F#5:1
        Cmaj7     | G5:1 E5:1.5 G5:.5
        Cm6       | Eb5:2 D5:1
        Gadd9/B   | D5:1 G5:1 B5:1
        Am7       | C5:1 B4:1 A4:1
        Dsus4     | G4:1 A4:2
        Gadd9     | G4:3`,
    },
    variation: {
      lead: 'flute', chordHits: VALLEY_ARPEGGIOS, bassHits: VALLEY_WALK, hasCounter: true,
      bars: `
        Em7       | E5:.5 F#5:.5 G5:1 B4:1
        A7        | C#5:1.5 E5:.5 A4:1
        Em9       | G5:.5 F#5:.5 E5:1 D5:1
        Bm7       | D5:1.5 F#5:.5 B4:1
        Cmaj9     | E5:.5 D5:.5 B4:1 G4:1
        G/B       | D5:1 B4:.5 D5:.5 G5:1
        Am7       | A5:1 G5:.5 E5:.5 C5:1
        B7        | B4:1 D#5:1 F#5:1
        Em7       | G5:2 E5:1
        Fmaj7     | A5:1 E5:1 C5:1
        Cmaj7/E   | G5:1 E5:.5 D5:.5 B4:1
        Dsus4     | A4:2 D5:1`,
    },
    bridge: {
      lead: 'flute', chordHits: VALLEY_CHORDS, bassHits: VALLEY_BASS, hasCounter: true,
      bars: `
        Ebmaj7    | G5:2 F5:1
        Bb/D      | D5:2 F5:1
        Cm7       | Eb5:2 D5:1
        Abmaj7    | C5:2 Eb5:1
        Ebmaj7/G  | Bb4:1 D5:1 G5:1
        Fm7       | Ab5:1.5 G5:.5 C5:1
        Am7b5     | Eb5:1 C5:1 A4:1
        D7        | F#5:2 A4:1`,
    },
    rest: {
      lead: 'celesta', chordHits: VALLEY_ARPEGGIOS, bassHits: VALLEY_BASS, hasGlints: true,
      bars: `
        Gadd9     | -:3
        Em7       | -:3
        Cmaj9     | -:3
        Gadd9/B   | -:3
        Am9       | -:3
        Dsus4     | -:3`,
    },
    reprise: {
      lead: 'celesta', chordHits: VALLEY_ARPEGGIOS, bassHits: VALLEY_BASS, hasCounter: true,
      bars: `
        Gadd9     | D5:1 G5:1.5 A5:.5
        D/F#      | A5:2 F#5:1
        Em7       | G5:1 B5:1.5 A5:.5
        Cmaj7     | G5:2 E5:1
        Cm6       | Eb5:1 G5:1.5 Eb5:.5
        Gadd9/B   | D5:2 B4:1
        Am7       | C5:1 E5:1 B4:1
        Dsus4     | A4:2 G4:1
        Gadd9     | D5:3
        G         | -:3`,
    },
  },
}

/** Hijaz on D, a lute at the edge of the sand. The melody mostly walks through the wide step of the mode. The bridge rests in B flat, as an oasis. */
const DESERT: Score = {
  beatsPerMinute: 76, beatsPerBar: 4, swing: 0.05, chordTone: 'harp', level: 1.08,
  forms: [
    ['intro', 'theme', 'rest', 'variation', 'bridge', 'reprise'],
    ['rest', 'variation', 'bridge', 'theme', 'intro', 'reprise'],
    ['intro', 'variation', 'theme', 'bridge', 'rest', 'reprise'],
  ],
  sections: {
    intro: {
      lead: 'oud', chordHits: DUNE_ARPEGGIOS, bassHits: HELD_BASS, hasGlints: true,
      bars: `
        Dsus4     | -:4
        Cm7       | -:4
        D         | -:2 A4:.5 Bb4:.5 A4:1
        Gmadd9    | -:4
        Ebmaj7    | -:2 G4:.5 Bb4:.5 D5:1
        Dsus4     | -:4`,
    },
    theme: {
      lead: 'oud', chordHits: DUNE_CHORDS, bassHits: DUNE_BASS, drums: 'frame',
      bars: `
        D         | -:.5 D5:.5 Eb5:.5 D5:.5 A4:2
        Gmadd9    | -:.5 Bb4:.5 C5:.5 Bb4:.5 A4:.5 G4:1.5
        Cm7       | -:1 G4:.5 A4:.5 Bb4:1 C5:1
        Dsus4     | A4:3 -:1
        D         | -:.5 D5:.5 Eb5:.5 F#5:.5 G5:.5 F#5:1.5
        Ebmaj7    | G5:1 F5:.5 Eb5:.5 D5:2
        Cm9       | -:.5 Eb5:.5 D5:.5 C5:.5 Bb4:1 C5:1
        D         | A4:2.5 -:1.5
        Gmadd9    | -:.5 D5:.5 G5:1 F5:.5 D5:1.5
        Bbmaj9    | F5:1 Eb5:.5 D5:.5 C5:2
        Ebmaj7 D  | Bb4:.5 A4:.5 G4:1 F#4:1 A4:1
        Dsus4     | D5:3 -:1`,
    },
    variation: {
      lead: 'flute', chordHits: DUNE_ARPEGGIOS, bassHits: DUNE_BASS, drums: 'frame', hasCounter: true,
      bars: `
        Gmadd9    | -:1 D5:1 G5:1.5 A5:.5
        Ebmaj9    | G5:1.5 A5:.5 Bb5:1 G5:1
        Cm7       | -:1 G5:.5 F5:.5 Eb5:1 C5:1
        D         | D5:1 Eb5:.5 F#5:2.5
        Gmadd9    | -:.5 G5:.5 A5:.5 Bb5:.5 A5:1 G5:1
        Bbmaj7    | F5:2 D5:1 F5:1
        Am7b5     | Eb5:1.5 D5:.5 C5:2
        D7b9      | -:1 A4:1 C5:1 Eb5:1
        Cm9       | D5:1.5 Eb5:.5 G5:2
        Ebmaj7    | Bb4:1 D5:1 G5:2
        Dsus4 D   | G5:1 D5:1 F#5:2
        Gmadd9    | D5:3 -:1`,
    },
    bridge: {
      lead: 'qanun', chordHits: DUNE_CHORDS, bassHits: HELD_BASS, hasCounter: true,
      bars: `
        Bbmaj9    | D5:2 F5:1 A5:1
        Gm7       | G5:1.5 F5:.5 D5:2
        Ebmaj9    | -:1 Bb4:1 D5:1 F5:1
        F9sus     | G5:2 F5:1 C5:1
        Dm7       | A5:1.5 F5:.5 D5:2
        Ebmaj7    | G5:1 D5:1 Bb4:2
        Cm9       | -:1 C5:1 D5:1 G5:1
        D7b9      | F#5:2 Eb5:.5 D5:.5 C5:1`,
    },
    rest: {
      lead: 'oud', chordHits: DUNE_ARPEGGIOS, bassHits: HELD_BASS, hasGlints: true,
      bars: `
        Dsus4     | -:4
        Cm9       | -:4
        Ebmaj7    | -:4
        Dsus4     | -:4`,
    },
    reprise: {
      lead: 'oud', chordHits: DUNE_ARPEGGIOS, bassHits: DUNE_BASS, hasCounter: true,
      bars: `
        D         | -:.5 D5:.5 Eb5:.5 D5:.5 A4:2
        Gmadd9    | -:.5 Bb4:.5 C5:.5 Bb4:.5 A4:.5 G4:1.5
        Ebmaj7    | -:.5 G4:.5 Bb4:.5 D5:.5 G5:2
        Cm7       | Eb5:1 D5:.5 C5:2.5
        Gmadd9    | -:1 D5:.5 C5:.5 Bb4:1 A4:1
        Am7b5 D7b9 | C5:1 Eb5:.5 D5:.5 C5:1 A4:1
        Dsus4     | -:.5 Bb4:.5 A4:.5 G4:.5 A4:2
        D         | -:4`,
    },
  },
}

/** A serenade in six quick beats: the guitar sings the verse in A minor, the mandolin answers in A major, where every piece ends. Its long notes are tremolos: they stay in two parts, so that the ear can rest. */
const OLD_TOWN: Score = {
  beatsPerMinute: 168, beatsPerBar: 6, swing: 0, chordTone: 'guitar', level: 1.12,
  forms: [
    ['intro', 'verse', 'refrain', 'rest', 'dance', 'reprise'],
    ['rest', 'dance', 'verse', 'refrain', 'intro', 'reprise'],
    ['intro', 'dance', 'rest', 'verse', 'refrain', 'reprise'],
  ],
  sections: {
    intro: {
      lead: 'guitar', chordHits: PIAZZA_ARPEGGIOS, bassHits: PIAZZA_HELD_BASS, hasGlints: true,
      bars: `
        Amadd9    | -:6
        Dm6       | -:6
        Fmaj7     | -:3 C5:1 E5:1 A5:1
        E7        | G#5:3 -:3
        Amadd9/C  | -:6
        Dm7       | -:3 D5:1 F5:1 E5:1
        Bm7b5     | D5:3 -:3
        Esus4 E7  | -:6`,
    },
    verse: {
      lead: 'guitar', chordHits: PIAZZA_CHORDS, bassHits: PIAZZA_BASS,
      bars: `
        Am        | -:1 A4:1 C5:1 E5:2 D5:1
        Dm6       | F5:2 E5:1 D5:3
        E7        | -:1 B4:1 D5:1 G#4:2 B4:1
        Am        | C5:3 A4:2 -:1
        Am/G      | -:1 A4:1 C5:1 E5:2 A5:1
        Fmaj7     | G5:2 F5:1 E5:3
        Bbmaj7    | D5:2 F5:1 D5:2 C5:1
        E7        | B4:5 -:1
        Fmaj7     | -:1 C5:1 F5:1 A5:2 G5:1
        G7        | F5:2 E5:1 D5:3
        Cmaj7     | -:1 G4:1 C5:1 E5:2 D5:1
        Am        | C5:2 B4:1 A4:3
        Dm7       | F5:2 D5:1 A5:2 F5:1
        Am/E      | E5:3 C5:2 -:1
        B7 E7     | F#5:2 D#5:1 E5:2 D5:1
        Am        | C5:1 B4:1 A4:3 -:1`,
    },
    refrain: {
      lead: 'mandolin', chordHits: PIAZZA_ARPEGGIOS, bassHits: PIAZZA_BASS, hasCounter: true,
      bars: `
        A         | C#5:3 E5:3
        A69       | F#5:2 E5:1 E5:3
        Bm7       | D5:3 F#5:3
        E7        | G#5:2 F#5:1 E5:3
        A         | C#5:3 A5:3
        C#m7      | G#5:2 F#5:1 E5:3
        D         | F#5:2 E5:1 D5:2 F#5:1
        Esus4 E7  | E5:5 -:1
        A         | C#5:3 E5:3
        A7        | G5:2 F#5:1 E5:3
        D         | F#5:3 A5:3
        Dm6       | F5:2 E5:1 D5:3
        A/E       | E5:3 C#5:2 D5:1
        F#7       | C#5:2 E5:1 A#4:3
        Bm7 E7    | D5:2 C#5:1 B4:2 G#4:1
        A         | A4:5 -:1`,
    },
    dance: {
      lead: 'mandolin', chordHits: PIAZZA_CHORDS, bassHits: PIAZZA_STEPS, drums: 'tambourine',
      bars: `
        Am        | E5:1 C5:1 E5:1 A5:2 E5:1
        Dm7       | F5:1 D5:1 F5:1 A5:2 F5:1
        G7        | D5:1 B4:1 D5:1 G5:2 D5:1
        Cmaj7     | E5:2 C5:1 E5:2 -:1
        Fmaj7     | A5:1 G5:1 F5:1 E5:2 F5:1
        Bm7b5     | D5:1 F5:1 D5:1 B4:2 D5:1
        E7b9      | G#4:1 B4:1 D5:1 F5:2 E5:1
        Am        | C5:2 B4:1 A4:2 -:1
        F         | C5:1 A4:1 C5:1 F5:2 A5:1
        C/E       | G5:2 E5:1 C5:2 E5:1
        Dm7 E7    | D5:1 F5:1 A5:1 G#5:1 E5:1 D5:1
        Am        | C5:2 E5:1 A4:2 -:1`,
    },
    rest: {
      lead: 'guitar', chordHits: PIAZZA_ARPEGGIOS, bassHits: PIAZZA_HELD_BASS, hasGlints: true,
      bars: `
        Amadd9    | -:6
        Fmaj7     | -:6
        C/E       | -:6
        Dm7       | -:6
        Bbmaj7    | -:6
        Esus4 E7  | -:6`,
    },
    reprise: {
      lead: 'mandolin', chordHits: PIAZZA_ARPEGGIOS, bassHits: PIAZZA_BASS, hasCounter: true,
      bars: `
        Am        | -:1 A4:1 C5:1 E5:2 D5:1
        Dm6       | F5:2 E5:1 D5:2 -:1
        E7        | -:1 B4:1 D5:1 G#5:2 F#5:1
        A         | E5:2 C#5:1 E5:2 -:1
        D         | F#5:3 A5:3
        Dm6       | F5:2 E5:1 D5:2 -:1
        A/E       | C#5:2 E5:1 E5:2 D5:1
        Bm7 E7    | D5:2 C#5:1 B4:2 G#4:1
        A         | A4:5 -:1
        A69       | -:6`,
    },
  },
}

export const SCORES: Record<PlaceId, Score> = {
  city: CITY, sea: SEA, mountain: MOUNTAIN, desert: DESERT, oldTown: OLD_TOWN,
}
