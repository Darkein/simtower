/** What an event of the wheel says, whatever sends it. */
export interface WheelInput {
  deltaX: number
  deltaY: number
  /** 0 for pixels. Firefox only counts in lines when it is read before the deltas. */
  deltaMode: number
  /** The older measure: 120 for a notch. Missing in some browsers. */
  wheelDeltaY?: number
  ctrlKey: boolean
  timeStamp: number
}

export type WheelMove = { kind: 'scroll'; x: number; y: number } | { kind: 'zoom'; factor: number }

/** `smoothed`: a mouse whose driver sends the same events as a trackpad. */
export type WheelDevice = 'mouse' | 'smoothed' | 'trackpad'
/** `notched` counts notches and `smooth` measures the movement; `doubt` waits for more events. */
type Mode = 'scroll' | 'notched' | 'smooth' | 'pinch' | 'doubt'

export interface WheelMemory {
  /** The last one recognised: it settles the starts that could come from both. */
  device?: WheelDevice
  gesture?: { mode: Mode; hasCtrl: boolean; at: number; waiting: WheelInput[] }
  /** The same amount again and again: the ratchet of a fine wheel. */
  repeated: { size: number; times: number }
  /** What could come from fingers, without any move to the side since the page was opened. */
  upright: { gestures: number; events: number } | undefined
}

export const NEW_WHEEL: WheelMemory = { repeated: { size: 0, times: 0 }, upright: { gestures: 0, events: 0 } }

/** Longer than between two events of a trackpad that glides to a stop. */
const PAUSE_MS = 200
const NOTCH = 120
/** macOS counts 40 pixels for a notch, and says 3 for each pixel in the older measure. Its trackpads do the same. */
const COCOA_RATIO = 3
const NOTCH_STEP = 1.35
const NOTCH_LINES = 3
const NOTCH_PX = 100
/** macOS cuts a notch into tenths when the wheel turns slowly: those that follow each other faster than this share one. */
const FASTEST_NOTCH_MS = 80
/** Chrome adds up the notches of the same frame. macOS counts more of them than were turned, when they are quick: one at a time there. */
const MOST_NOTCHES = 3
/** The smallest notch, that of macOS. No pinch begins so fast. */
const SMALLEST_NOTCH_PX = 40
const PINCH_SPEED = 0.012
const LINE_PX = 20
/** A first event as large as this is no finger that begins to slide. */
const SUDDEN_PX = 50
const DOUBT_EVENTS = 3
/** The finest wheels cut a notch in 8 to 15 parts. Below it, a slow finger repeats itself too. */
const SMALLEST_PART = 8
/** A half or a quarter of a notch has no trace of the fixed point: it could be both. */
const COCOA_HALVES = 5
const REPEATED_TIMES = 6
/** Fingers never stay so straight for so long. The wheel of a mouse whose driver smooths it does. */
const UPRIGHT = { gestures: 6, events: 100 }

/**
 * A mouse wheel zooms, two fingers on a trackpad move the view, and a pinch zooms. No browser says which one it is.
 * It is decided at the start of a gesture and kept until a pause, so that the same gesture never does both.
 * `alwaysZooms`: the player has settled it, for a mouse whose driver smooths the wheel.
 */
export function readWheel(memory: WheelMemory, input: WheelInput, alwaysZooms = false): { memory: WheelMemory; move?: WheelMove } {
  // The marks that a trackpad sends when fingers touch it and leave it.
  if (input.deltaX === 0 && input.deltaY === 0) return { memory }
  const before = memory.gesture
  const isSame = before !== undefined && before.hasCtrl === input.ctrlKey && (before.mode === 'doubt' || input.timeStamp - before.at <= PAUSE_MS)
  const learnt = learn(memory, input, !isSame)
  const gesture = { hasCtrl: input.ctrlKey, at: input.timeStamp, waiting: [] }
  if (isSame && before.mode !== 'doubt') {
    return { memory: { ...learnt, gesture: { ...gesture, mode: before.mode } }, move: moveOf(before.mode, input, input.timeStamp - before.at) }
  }
  const waiting = isSame ? [...before.waiting, input] : [input]
  const { mode, device } = decide(learnt, waiting, alwaysZooms)
  if (mode === 'doubt') return { memory: { ...learnt, gesture: { ...gesture, mode, waiting } } }
  const sum = { ...input, deltaX: total(waiting, 'deltaX'), deltaY: total(waiting, 'deltaY'), wheelDeltaY: input.wheelDeltaY === undefined ? undefined : total(waiting, 'wheelDeltaY') }
  return { memory: { ...learnt, device, gesture: { ...gesture, mode } }, move: moveOf(mode, sum, Infinity) }
}

const total = (inputs: WheelInput[], key: 'deltaX' | 'deltaY' | 'wheelDeltaY') => inputs.reduce((sum, input) => sum + (input[key] ?? 0), 0)

function decide({ device }: WheelMemory, waiting: WheelInput[], alwaysZooms: boolean): { mode: Mode; device?: WheelDevice } {
  const input = waiting.at(-1)!
  if (input.ctrlKey) return isTurnedWithCtrl(input) ? { mode: mouseMode(input), device: 'mouse' } : { mode: 'pinch', device }
  const sure = deviceAtStart(input, device)
  // To the side only: fingers, a wheel that tilts, or the Shift key. Nothing there can zoom.
  if (input.deltaY === 0) return { mode: 'scroll', device }
  if (alwaysZooms) return { mode: mouseMode(input), device }
  const known = sure ?? (device === 'mouse' && isTooFine(input) ? 'trackpad' : device) ?? guess(waiting)
  if (!known) return { mode: 'doubt' }
  return { mode: known === 'trackpad' ? 'scroll' : mouseMode(input), device: known }
}

/** At the start only: a trackpad at full speed goes through these amounts too. On macOS it may even begin there, when the page was busy. */
const deviceAtStart = (input: WheelInput, last?: WheelDevice) => deviceOf(input) ?? (isWholeNotch(input) && !(last === 'trackpad' && isCocoa(input)) ? 'mouse' : undefined)

/** A pinch comes with this key too. Chrome gives a whole notch to each of its events, however small. */
const isTurnedWithCtrl = (input: WheelInput) =>
  input.deltaMode !== 0 || (isCocoaNotch(input) && isCocoa(input)) || (isWholeNotch(input) && Math.abs(input.deltaY) > SMALLEST_NOTCH_PX - 1)

function deviceOf(input: WheelInput): WheelDevice | undefined {
  if (input.deltaMode !== 0 || isCocoaNotch(input)) return 'mouse'
  return input.deltaX !== 0 && input.deltaY !== 0 ? 'trackpad' : undefined
}

function guess(waiting: WheelInput[]): WheelDevice | undefined {
  const [first] = waiting
  if (Math.abs(first.deltaY) >= SUDDEN_PX) return 'mouse'
  if (waiting.length < DOUBT_EVENTS) return undefined
  return waiting.every((input) => isFine(input) && Math.abs(input.deltaY) === Math.abs(first.deltaY)) ? 'mouse' : 'trackpad'
}

const isWholeNotch = ({ wheelDeltaY = 0 }: WheelInput) => wheelDeltaY !== 0 && wheelDeltaY % NOTCH === 0

/** macOS sends the tenths of a notch as binary fractions: 4.000244 pixels, 7.999878… Everything else there is whole. */
function isCocoaNotch({ deltaY }: WheelInput): boolean {
  const gap = Math.abs(deltaY - Math.round(deltaY))
  return gap > 0.00001 && gap < 0.01
}

const isCocoa = ({ deltaY, wheelDeltaY = 0 }: WheelInput) => Math.abs(Math.abs(wheelDeltaY) - COCOA_RATIO * Math.abs(deltaY)) <= 1
/** What a fine wheel sends for a part of a notch. */
const isFine = (input: WheelInput) => !isCocoa(input) && Math.abs(input.wheelDeltaY ?? 0) >= SMALLEST_PART

/** No part of a notch is so small, and macOS never sends this for a wheel. */
const isTooFine = (input: WheelInput) => input.wheelDeltaY !== undefined && (Math.abs(input.wheelDeltaY) < SMALLEST_PART || (isCocoa(input) && input.deltaY % COCOA_HALVES !== 0))

const mouseMode = (input: WheelInput): Mode => (isCocoaNotch(input) || isWholeNotch(input) || (input.deltaMode !== 0 && Number.isInteger(input.deltaY)) ? 'notched' : 'smooth')

/** What an event tells of the device counts for the next gestures: the present one goes on as it began. */
function learn(memory: WheelMemory, input: WheelInput, isStart: boolean): WheelMemory {
  if (input.ctrlKey) return memory
  const size = isFine(input) && input.deltaX === 0 ? Math.abs(input.deltaY) : 0
  const repeated = { size, times: size > 0 && size === memory.repeated.size ? memory.repeated.times + 1 : 1 }
  const sure = deviceOf(input)
  const upright = sure === 'trackpad' || !memory.upright ? undefined : sure || isFine(input) || isWholeNotch(input) ? memory.upright : { gestures: memory.upright.gestures + Number(isStart), events: memory.upright.events + 1 }
  const isStraight = upright !== undefined && upright.gestures >= UPRIGHT.gestures && upright.events >= UPRIGHT.events
  const device = sure ?? (size > 0 && repeated.times >= REPEATED_TIMES ? 'mouse' : isStraight ? 'smoothed' : memory.device)
  return { ...memory, repeated, upright, device }
}

function moveOf(mode: Mode, input: WheelInput, elapsed: number): WheelMove | undefined {
  const { deltaX, deltaY, deltaMode } = input
  if (mode === 'scroll') {
    const px = deltaMode === 0 ? 1 : LINE_PX
    return { kind: 'scroll', x: deltaX * px, y: deltaY * px }
  }
  if (deltaY === 0) return undefined
  if (mode === 'pinch') return { kind: 'zoom', factor: Math.max(1 / NOTCH_STEP, Math.min(NOTCH_STEP, Math.exp(-deltaY * PINCH_SPEED))) }
  const size = mode === 'notched' ? Math.max(notchesOf(input), Math.min(1, elapsed / FASTEST_NOTCH_MS)) : isCocoa(input) ? Math.abs(deltaY) / NOTCH_PX : notchesOf(input)
  return { kind: 'zoom', factor: NOTCH_STEP ** (-Math.sign(deltaY) * Math.min(deltaMode !== 0 || isCocoa(input) ? 1 : MOST_NOTCHES, size)) }
}

function notchesOf({ deltaY, deltaMode, wheelDeltaY }: WheelInput): number {
  if (wheelDeltaY) return Math.abs(wheelDeltaY) / NOTCH
  return Math.abs(deltaY) / (deltaMode === 0 ? NOTCH_PX : NOTCH_LINES)
}
