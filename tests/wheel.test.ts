import { expect, test } from 'vitest'
import { NEW_WHEEL, readWheel, type WheelInput, type WheelMemory, type WheelMove } from '../src/ui/wheel.ts'

/** What is sent, one event after the other: [ms since the one before, deltaY, wheelDeltaY, deltaX, deltaMode, ctrlKey]. */
type Sent = [gap: number, deltaY: number, wheelDeltaY: number | undefined, deltaX?: number, deltaMode?: number, ctrlKey?: boolean]

/** Each device as the browsers report it. `ratio` is what the older measure says for one pixel. */
const steady = (count: number, gap: number, deltaY: number, wheelDeltaY: number | undefined, mode = 0): Sent[] => Array.from({ length: count }, () => [gap, deltaY, wheelDeltaY, 0, mode])
const fingers = (deltas: number[], ratio: number, sides: number[] = []): Sent[] => deltas.map((deltaY, index) => [index === 0 ? 400 : 16, deltaY, -deltaY * ratio, sides[index] ?? 0])
/** Tenths of a notch, as macOS cuts and speeds them up, in fixed point. */
const cocoa = (tenths: number[], gap: number): Sent[] => tenths.map((count, index) => {
  const ticks = Math.ceil((count / 10) * 65536) / 65536
  return [index === 0 ? 400 : gap, ticks * 40, -Math.trunc(ticks * 120)]
})

const SWIPE = [1, 2, 4, 9, 17, 26, 38, 44, 40, 52, 61, 58, 40, 55, 49, 42, 36, 31, 26, 22, 18, 15, 12, 10, 8, 6, 5, 4, 3, 3, 2, 2, 1, 1, 1, 1]
const NOTCHED: Record<string, Sent[]> = {
  'Chrome and Edge on Windows': steady(5, 90, 100, -120),
  'Chrome on Windows, display at 125 %': steady(5, 90, 80, -120),
  'Chrome on Windows, display at 225 %': steady(5, 90, 44.44444274902344, -120),
  'Chrome on Linux': steady(5, 90, 120, -120),
  'an older Chrome on Linux': steady(5, 90, 53, -120),
  'Firefox on Windows and Linux': steady(5, 90, 3, -120, 1),
  'Firefox without the older measure': steady(5, 90, 3, undefined, 1),
  'Firefox on macOS': steady(5, 90, 1, -40, 1),
  'Chrome and Safari on macOS, slowly': cocoa([1, 1, 1, 1, 1], 300),
}
/** Their first events are small, the next ones large: this is what used to move the view, then zoom. */
const FREE_SPINNING: Record<string, Sent[]> = {
  'macOS, faster and faster': cocoa([1, 1, 2, 3, 5, 8, 13, 21, 34, 40, 28, 15, 7, 3, 1], 12),
  'Windows, in fifteenths': [...steady(4, 12, 12.5, -15), ...steady(4, 8, 50, -60), ...steady(4, 8, 150, -180), ...steady(6, 12, 25, -30), ...steady(4, 16, 12.5, -15)],
  'Windows, display at 150 %': [...steady(4, 12, 8.333333015441895, -15), ...steady(4, 8, 66.66666412353516, -120), ...steady(4, 12, 8.333333015441895, -15)],
  'Linux, in eighths': [...steady(6, 12, 15, -15), ...steady(6, 8, 60, -60), ...steady(6, 12, 15, -15)],
  'Firefox on Windows': [...steady(6, 12, 0.375, -15, 1), ...steady(6, 8, 1.5, -60, 1)],
}
const TRACKPADS: Record<string, Sent[]> = {
  'macOS': fingers(SWIPE, 3, [0, 0, -1, -1, -2, -1, 0, 1]),
  'macOS, straight down': fingers(SWIPE, 3),
  'macOS, page at 110 %': fingers(SWIPE, 3).map(([gap, deltaY, wheel]) => [gap, deltaY / 1.1, wheel]),
  'Firefox': fingers(SWIPE.map((delta) => delta * 1.2), 3, [0, 0.4, 1.6]),
  'Chrome on Windows': fingers(SWIPE, 1, [0, 0, 1, 2, 2]),
  'Chrome on Windows, display at 150 %': fingers(SWIPE.map((delta) => delta / 1.5), 1.5, [0, 0, 0.6666]),
  'Chrome on Linux': fingers(SWIPE.map((delta) => delta * 0.8 + 0.3), 1),
  'to the side, then down': [[400, 0, 0, 3], ...fingers(SWIPE, 3, [4, 6, 9, 5, 2]).map((sent, index): Sent => (index === 0 ? [16, sent[1], sent[2], sent[3]] : sent))],
  'a Magic Mouse, which is a small trackpad': fingers([1, 1, 3, 8, 15, 24, 33, 29, 24, 20, 16, 13, 10, 8, 6, 4, 3, 2, 1, 1], 3, [0, 1]),
}

function play(sent: Sent[], memory: WheelMemory = NEW_WHEEL): { moves: WheelMove[]; memory: WheelMemory } {
  const moves: WheelMove[] = []
  let timeStamp = (memory.gesture?.at ?? 0) + 1000
  for (const [gap, deltaY, wheelDeltaY, deltaX = 0, deltaMode = 0, ctrlKey = false] of sent) {
    timeStamp += gap
    const input: WheelInput = { deltaX, deltaY, wheelDeltaY, deltaMode, ctrlKey, timeStamp }
    const read = readWheel(memory, input)
    memory = read.memory
    if (read.move) moves.push(read.move)
  }
  return { moves, memory }
}
const kinds = (moves: WheelMove[]) => [...new Set(moves.map(({ kind }) => kind))]
const zoomOf = (moves: WheelMove[]) => moves.reduce((zoom, move) => (move.kind === 'zoom' ? zoom * move.factor : zoom), 1)
const notchesOf = (moves: WheelMove[]) => -Math.log(zoomOf(moves)) / Math.log(1.35)
const back = (sent: Sent[]): Sent[] => sent.map(([gap, deltaY, wheel, ...rest]) => [gap, -deltaY, wheel === undefined ? undefined : -wheel, ...rest])
const AFTER_MOUSE = play(NOTCHED['Chrome and Edge on Windows']).memory
const AFTER_TRACKPAD = play(TRACKPADS.macOS).memory

test.each(Object.entries(NOTCHED))('a notch of a mouse is one step: %s', (_, sent) => {
  for (const memory of [NEW_WHEEL, AFTER_MOUSE, AFTER_TRACKPAD]) {
    const { moves } = play(sent, memory)
    expect(kinds(moves)).toEqual(['zoom'])
    expect(notchesOf(moves)).toBeCloseTo(5)
    expect(notchesOf(play(back(sent), memory).moves), 'the other way').toBeCloseTo(-5)
  }
})

test.each(Object.entries(FREE_SPINNING))('a wheel that spins freely zooms, and only zooms: %s', (_, sent) => {
  for (const memory of [NEW_WHEEL, AFTER_MOUSE]) {
    const { moves } = play(sent, memory)
    expect(kinds(moves)).toEqual(['zoom'])
    const duration = sent.reduce((sum, [gap]) => sum + gap, 0)
    const turned = sent.reduce((sum, [, , wheel]) => sum + Math.abs(wheel!) / 120, 0)
    expect(notchesOf(moves), 'small events are no whole notches').toBeLessThanOrEqual(Math.max(turned, duration / 80) + 1.001)
    expect(notchesOf(moves)).toBeGreaterThan(turned / 6)
  }
})

test('a fine wheel zooms as much as it turns: eight eighths are a notch', () => {
  expect(notchesOf(play(steady(8, 15, 12.5, -15)).moves)).toBeCloseTo(1)
  expect(notchesOf(play(steady(80, 15, 15, -15)).moves)).toBeCloseTo(10)
})

test('a fine wheel after a trackpad is recognised by its ratchet, for the next gesture', () => {
  const first = play(steady(12, 15, 12.5, -15), AFTER_TRACKPAD)
  expect(kinds(first.moves), 'the doubt goes to the last device, and the gesture stays the same').toEqual(['scroll'])
  expect(kinds(play(steady(12, 15, 12.5, -15), first.memory).moves)).toEqual(['zoom'])
})

test.each(Object.entries(TRACKPADS))('two fingers move the view, and only move it: %s', (_, sent) => {
  for (const memory of [NEW_WHEEL, AFTER_TRACKPAD, AFTER_MOUSE]) {
    const { moves } = play([...sent, ...sent, ...back(sent)], memory)
    expect(kinds(moves)).toEqual(['scroll'])
    const total = moves.reduce((sum, move) => sum + (move.kind === 'scroll' ? move.y : 0), 0)
    expect(total, 'nothing of the movement is lost').toBeCloseTo(sent.reduce((sum, [, deltaY]) => sum + deltaY, 0))
  }
})

test('the mouse, then the trackpad, then the mouse: each one is known at its first event', () => {
  let { memory } = play(NOTCHED['Chrome and Safari on macOS, slowly'])
  for (let turn = 0; turn < 40; turn++) memory = play(NOTCHED['Chrome and Safari on macOS, slowly'], memory).memory
  for (const [sent, kind] of [[TRACKPADS['macOS, straight down'], 'scroll'], [FREE_SPINNING['macOS, faster and faster'], 'zoom'], [TRACKPADS.Firefox, 'scroll']] as const) {
    const played = play(sent, memory)
    expect(kinds(played.moves)).toEqual([kind])
    memory = played.memory
  }
})

test('fingers known on a Mac still move the view when a busy page hears of them late', () => {
  for (const first of [40, 80, 120]) expect(kinds(play(fingers([first, 55, 38, 20, 9, 3], 3), AFTER_TRACKPAD).moves)).toEqual(['scroll'])
})

test('a pinch zooms little by little, after a scroll and before another', () => {
  const pinch = [-0.4, -1.2, -2.5, -4, -6.5, -8, -7, -4.2, -2, -0.6].map((deltaY): Sent => [16, deltaY, 0, 0, 0, true])
  for (const memory of [NEW_WHEEL, AFTER_MOUSE, AFTER_TRACKPAD]) {
    const { moves } = play(pinch, memory)
    expect(moves).toHaveLength(10)
    expect(kinds(moves)).toEqual(['zoom'])
    expect(zoomOf(moves)).toBeCloseTo(Math.exp(36.4 * 0.012))
  }
  const { moves } = play([...fingers([2, 9, 14, 6], 3, [1]), ...pinch, ...fingers([2, 9, 14, 6], 3, [1]).map(([, ...rest]): Sent => [16, ...rest])])
  expect(moves.map(({ kind }) => kind)).toEqual([...Array(4).fill('scroll'), ...Array(10).fill('zoom'), ...Array(4).fill('scroll')])
})

test('Chrome gives a whole notch to each event of a pinch: it still follows the fingers', () => {
  // Recorded: two fingers of a trackpad that spread to 1.3, then come back.
  const spread: Sent[] = [[400, -1.2361341714859009, 120, 0, 0, true], [95, -13.097543716430664, 120, 0, 0, true], [106, -11.902787208557129, 120, 0, 0, true]]
  for (const memory of [NEW_WHEEL, AFTER_MOUSE, AFTER_TRACKPAD]) {
    const { moves, memory: after } = play(spread, memory)
    expect(zoomOf(moves)).toBeCloseTo(Math.exp(26.236 * 0.012), 2)
    expect(zoomOf(play(back(spread), memory).moves)).toBeCloseTo(Math.exp(-26.236 * 0.012), 2)
    expect(after.device, 'and says nothing of a mouse').toBe(memory.device)
  }
})

test('two notches that Chrome adds up in one event are two steps', () => {
  const recorded: Sent[] = [[400, -120, 120], [16, -240, 240], [16, -240, 240], [16, -120, 120]]
  expect(notchesOf(play(recorded).moves)).toBeCloseTo(-6)
})

test('a wheel turned with the Ctrl key keeps its step', () => {
  for (const [name, sent] of Object.entries(NOTCHED)) {
    expect(notchesOf(play(sent.map(([gap, y, wheel, , mode]): Sent => [gap, y, wheel, 0, mode, true])).moves), name).toBeCloseTo(5)
  }
})

test('a wheel that tilts, or the Shift key, moves the view to the side', () => {
  expect(play([[400, 0, 0, 100], [60, 0, 0, 100]], AFTER_MOUSE).moves).toEqual([{ kind: 'scroll', x: 100, y: 0 }, { kind: 'scroll', x: 100, y: 0 }])
  // A thumb that brushes the second wheel while the first one turns.
  expect(kinds(play([[400, 100, -120], [60, 0, 0, 30], [60, 100, -120]]).moves)).toEqual(['zoom'])
})

test('a wheel smoothed by its driver is known in the end: fingers never stay so straight', () => {
  const smoothed = fingers([2, 5, 9, 14, 18, 20, 18, 15, 12, 9, 7, 5, 4, 3, 2, 1, 1], 3)
  let memory = NEW_WHEEL
  for (let gesture = 0; gesture < 7; gesture++) {
    const played = play(smoothed, memory)
    expect(kinds(played.moves)).toHaveLength(1)
    memory = played.memory
  }
  const { moves } = play(smoothed, memory)
  expect(kinds(moves)).toEqual(['zoom'])
  expect(notchesOf(moves)).toBeCloseTo(1.45)
  // Not once fingers have been seen here.
  memory = AFTER_TRACKPAD
  for (let gesture = 0; gesture < 20; gesture++) memory = play(smoothed, memory).memory
  expect(kinds(play(smoothed, memory).moves)).toEqual(['scroll'])
})

test('the player may settle it: then everything zooms, from the first gesture, but a pinch and a move to the side', () => {
  const always = (sent: Sent[], memory = NEW_WHEEL) => {
    const moves: WheelMove[] = []
    let timeStamp = (memory.gesture?.at ?? 0) + 1000
    for (const [gap, deltaY, wheelDeltaY, deltaX = 0, deltaMode = 0, ctrlKey = false] of sent) {
      timeStamp += gap
      const read = readWheel(memory, { deltaX, deltaY, wheelDeltaY, deltaMode, ctrlKey, timeStamp }, true)
      memory = read.memory
      if (read.move) moves.push(read.move)
    }
    return moves
  }
  const smoothed = fingers([2, 5, 9, 14, 18, 20, 18, 15, 12, 9, 7, 5, 4, 3, 2, 1, 1], 3)
  for (const memory of [NEW_WHEEL, AFTER_TRACKPAD]) {
    const moves = always(smoothed, memory)
    expect(moves).toHaveLength(smoothed.length)
    expect(kinds(moves)).toEqual(['zoom'])
    expect(notchesOf(moves)).toBeCloseTo(1.45)
  }
  for (const sent of Object.values({ ...NOTCHED, ...FREE_SPINNING })) expect(kinds(always(sent))).toEqual(['zoom'])
  expect(kinds(always([[400, 0, 0, 30], [16, 0, 0, 40]]))).toEqual(['scroll'])
})

test('the empty events of a trackpad mean nothing', () => {
  expect(play([[0, 0, 0], [16, -0, 0, -0]]).moves).toEqual([])
})
