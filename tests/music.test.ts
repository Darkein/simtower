import { afterEach, describe, expect, test, vi } from 'vitest'
import { barsOf, compose, readChord, readMelody, secondsOf, voiceChord, type Bar, type Layer } from '../src/audio/composer.ts'
import type { Instruments, Played } from '../src/audio/instruments.ts'
import { Music, densityOf, tempoOf, type Mood } from '../src/audio/music.ts'
import { crickets, fountain } from '../src/audio/noises.ts'
import { SCORES } from '../src/audio/scores.ts'
import { ambienceLevels, bellStrokes } from '../src/audio/sound.ts'
import { PLACE_IDS } from '../src/data/places.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'

const PERFORMANCES = 15
const BLOCK_BARS = 8
const RANGES: Record<Layer, [number, number]> = {
  lead: [62, 87], counter: [55, 71], chords: [50, 73], pad: [50, 73], bass: [30, 62], drums: [72, 72], glints: [76, 95],
}
const MOODS: Mood[] = [
  { night: 0, morning: 0, fill: 0.5, weather: undefined },
  { night: 0, morning: 1, fill: 1, weather: undefined },
  { night: 1, morning: 0, fill: 0, weather: undefined },
  { night: 1, morning: 0, fill: 0, weather: 'storm' },
]

const performances = Array.from({ length: PERFORMANCES }, (_, index) => index)
const ALL_LAYERS = Object.keys(RANGES) as Layer[]
const writeBar = ({ notes }: Bar, layers: Layer[], density: number) => notes
  .filter(({ layer, presence }) => layers.includes(layer) && presence <= density)
  .map(({ layer, beat, pitch }) => `${layer}:${beat}:${pitch}`)
  .toSorted()
  .join()

function blocksOf(bars: Bar[], layers = ALL_LAYERS, density = 1): string[] {
  const written = bars.map((bar) => writeBar(bar, layers, density))
  return written.slice(0, 1 - BLOCK_BARS).map((_, index) => written.slice(index, index + BLOCK_BARS).join('|'))
}

describe.each(PLACE_IDS)('%s', (place) => {
  const score = SCORES[place]

  test('every bar of the melody is full', () => {
    for (const section of Object.values(score.sections)) {
      for (const { melody } of barsOf(section)) {
        const beats = melody.split(/\s+/).reduce((sum, token) => sum + Number(token.split(':')[1]), 0)
        expect(beats, melody).toBe(score.beatsPerBar)
      }
    }
  })

  test('each piece lasts from 2 to 3 minutes, at any hour', () => {
    for (const performance of performances) {
      for (const mood of MOODS) {
        const seconds = secondsOf(compose(place, performance), score.beatsPerMinute * tempoOf(mood))
        expect(seconds).toBeGreaterThan(120)
        expect(seconds).toBeLessThan(181)
      }
    }
  })

  test('each form plays every section once and ends with the reprise', () => {
    for (const form of score.forms) {
      expect(form.toSorted()).toEqual(Object.keys(score.sections).toSorted())
      expect(form.at(-1)).toBe('reprise')
    }
  })

  test('no block of 8 bars comes back within a piece', () => {
    for (const performance of performances) {
      const bars = compose(place, performance)
      for (const mood of MOODS) {
        const played = blocksOf(bars, ALL_LAYERS, densityOf(mood))
        expect(new Set(played).size).toBe(played.length)
      }
      const accompaniment = blocksOf(bars, ['chords', 'bass'])
      expect(new Set(accompaniment).size).toBe(accompaniment.length)
    }
  })

  test('two pieces in a row are different', () => {
    const [first, second] = [compose(place, 0), compose(place, 1)].map((bars) => new Set(blocksOf(bars)))
    expect([...first].some((block) => second.has(block))).toBe(false)
  })

  test('every note stays in the range of its voice', () => {
    for (const performance of performances) {
      for (const { notes, beats } of compose(place, performance)) {
        for (const { layer, pitch, beat, velocity, lateness } of notes) {
          const [low, high] = RANGES[layer]
          expect(pitch, layer).toBeGreaterThanOrEqual(low)
          expect(pitch, layer).toBeLessThanOrEqual(high)
          expect(beat).toBeLessThan(beats)
          expect(velocity).toBeLessThanOrEqual(1)
          expect(lateness).toBeLessThan(0.05)
        }
      }
    }
  })

  test('the voices of the chords move by small steps', () => {
    for (const form of score.forms) {
      let previous: number[] | undefined
      for (const { chords } of form.flatMap((name) => barsOf(score.sections[name]))) {
        for (const symbol of chords.split(' ')) {
          const voices = voiceChord(readChord(symbol), previous)
          expect(voices).toHaveLength(4)
          voices.forEach((voice, index) => expect(Math.abs(voice - (previous?.[index] ?? voice)), symbol).toBeLessThanOrEqual(5))
          previous = voices
        }
      }
    }
  })

  test('no long note of the melody rubs against its chord', () => {
    for (const [name, section] of Object.entries(score.sections)) {
      for (const { chords, melody } of barsOf(section)) {
        const symbols = chords.split(' ')
        const length = score.beatsPerBar / symbols.length
        for (const { beat, beats, pitch } of readMelody(melody)) {
          if (beats < 1.5) continue
          const symbol = symbols[Math.floor(beat / length)]
          const { root, voices } = readChord(symbol)
          const isHarsh = voices.some((interval) => (pitch - root - interval + 144) % 12 === 1)
          expect(isHarsh, `${name}: ${symbol} ${melody}`).toBe(false)
        }
      }
    }
  })
})

test('every place has its own piece, in 6 parts', () => {
  expect(new Set(Object.values(SCORES)).size).toBe(PLACE_IDS.length)
  for (const { sections } of Object.values(SCORES)) expect(Object.keys(sections)).toHaveLength(6)
})

test('the bass of the desert never holds its root under the flat second, except in the chord made for it', () => {
  for (const section of Object.values(SCORES.desert.sections)) {
    for (const { chords } of barsOf(section)) {
      for (const symbol of chords.split(' ').filter((name) => !name.endsWith('7b9'))) {
        const { root, bass, voices } = readChord(symbol)
        expect(voices.some((interval) => (root + interval - bass + 12) % 12 === 1), symbol).toBe(false)
      }
    }
  }
})

test('the desert has a light wind by day, and sings from the evening on as the old town does', () => {
  const [day, evening, night] = [0, 0.5, 1].map((dark) => ambienceLevels('desert', dark, 0, undefined))
  expect(day.crickets).toBe(0)
  expect(day.wind).toBeGreaterThan(night.wind)
  expect(day.wind).toBeLessThan(ambienceLevels('mountain', 0, 0, undefined).wind)
  expect(evening.crickets).toBeGreaterThan(0)
  expect(night.crickets).toBeGreaterThan(evening.crickets)
  expect(day.waves + day.foam + day.traffic + day.hum).toBe(0)
  expect(PLACE_IDS.filter((place) => ambienceLevels(place, 1, 0, undefined).crickets > 0)).toEqual(['desert', 'oldTown'])
})

test('only the old town has a fountain, and its crickets hide from the rain', () => {
  expect(PLACE_IDS.filter((place) => ambienceLevels(place, 0, 0, undefined).fountain > 0)).toEqual(['oldTown'])
  expect(ambienceLevels('oldTown', 1, 0, 'rain').crickets).toBe(0)
  for (const samples of fountain().channels) expect(samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)).toBeLessThan(1)
})

test('the bells ring once at each of their hours, whatever the speed', () => {
  for (const step of [1, 3, 7, 24]) {
    const rung: number[] = []
    for (let tick = 0; tick < 2 * TICKS_PER_DAY; tick += step) rung.push(bellStrokes(tick, tick + step))
    expect(rung.filter((strokes) => strokes > 0), `every ${step} ticks`).toEqual([3, 6, 4, 3, 6, 4])
  }
  expect(bellStrokes(at(7), at(20))).toBe(0)
  expect(bellStrokes(at(8), at(8))).toBe(0)
})

test('the crickets rest now and then, and never clip', () => {
  const { rate, channels } = crickets()
  for (const samples of channels) {
    expect(samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)).toBeLessThan(1)
    expect(samples.filter((sample) => Math.abs(sample) < 0.001).length / rate).toBeGreaterThan(3)
  }
})

test('the music thins out at night and in bad weather, and fills up with the tower', () => {
  const day: Mood = { night: 0, morning: 0, fill: 0.5, weather: undefined }
  expect(densityOf({ ...day, night: 1 })).toBeLessThan(densityOf(day))
  expect(densityOf({ ...day, weather: 'storm' })).toBeLessThan(densityOf(day))
  expect(densityOf({ ...day, fill: 1 })).toBeGreaterThan(densityOf(day))
  expect(tempoOf({ ...day, night: 1 })).toBeLessThan(tempoOf(day))
})

class FakeNode {
  readonly gain = { setTargetAtTime() {}, cancelScheduledValues() {} }
  readonly frequency = { setTargetAtTime() {} }
  connect<Target>(target: Target): Target {
    return target
  }
}
afterEach(() => vi.unstubAllGlobals())

test('pausing several times before the first bar takes it back only once', () => {
  for (const name of ['GainNode', 'BiquadFilterNode', 'ConvolverNode', 'StereoPannerNode']) vi.stubGlobal(name, FakeNode)
  const context = { currentTime: 0, sampleRate: 100, createBuffer: (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) }) }
  const starts: number[] = []
  const instruments = { play: ({ start }: Played) => starts.push(start), stopAll() {} }
  const music = new Music(context as unknown as BaseAudioContext, instruments as unknown as Instruments, new FakeNode() as unknown as AudioNode)
  const update = (time: number, isRunning: boolean) => {
    context.currentTime = time
    music.update('city', MOODS[0], isRunning)
  }
  update(3, true)
  expect(starts.length).toBeGreaterThan(0)
  for (const time of [3.2, 3.6, 4]) {
    update(time, false)
    update(time + 0.2, true)
  }
  starts.length = 0
  for (let time = 4.4; time < 12; time += 0.2) update(time, true)
  expect(starts.length).toBeGreaterThan(0)
})
