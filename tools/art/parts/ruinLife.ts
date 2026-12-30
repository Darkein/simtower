import { Pixels } from '../engine.ts'

/* The small animals of ruins, and dust. Small enough to be written letter by letter. */

const COATS = [{ a: '#d98a3c', b: '#b0662a', c: '#f6e3c4' }, { a: '#3b3634', b: '#262220', c: '#8d8078' }, { a: '#cfc4b4', b: '#a39686', c: '#fffaf0' }] as const

const ASLEEP = [
  '..................',
  '...a.a............',
  '...aaaa...aaaa....',
  '..aabaaaaabaabaa..',
  '..aaaaaabaaabaaaa.',
  '..caacaaaaaaaaaaaa',
  '...ccccaaccccaaaba',
  '..bbbbbbbbbbbbbbb.',
]
/** It breathes: the back goes up by a row. */
const BREATHING = [
  '..........aaaa....',
  '...a.a...aaaaaa...',
  '...aaaa.aabaabaa..',
  '..aabaaaaabaabaaa.',
  '..aaaaaabaaabaaaaa',
  '..caacaaaaaaaaaaaa',
  '...ccccaaccccaaaba',
  '..bbbbbbbbbbbbbbb.',
]
const RUNNING = [
  [
    'a.................',
    '.a............a.a.',
    '.a............aaaa',
    '.aaaaaaaaaaaaaabac',
    '..aabaabaabaaaaaac',
    '..aaaaaaaaaaaa....',
    '.aa..cccccc..aa...',
    'aa.............aa.',
  ],
  [
    '..................',
    'aa............a.a.',
    '.aa...........aaaa',
    '..aaaaaaaaaaaaabac',
    '..aabaabaabaaaaaac',
    '..aaaaaaaaaaaa....',
    '....aa.cc.aa......',
    '.....aa..aa.......',
  ],
]

/** `asleep.0`, `asleep.1`, `run.0`, `run.1`, looking right. */
export const CAT_POSES = ['asleep.0', 'asleep.1', 'run.0', 'run.1'] as const
export function paintCat(coat: number, pose: (typeof CAT_POSES)[number]): Pixels {
  const rows = { 'asleep.0': ASLEEP, 'asleep.1': BREATHING, 'run.0': RUNNING[0], 'run.1': RUNNING[1] }[pose]
  return new Pixels(18, 8).map(0, 0, rows, COATS[coat])
}

const PIGEON = { a: '#8d97a3', b: '#5f6873', c: '#c9d0d6', d: '#4f8f7c', e: '#e08a3c' }
const PIGEONS = {
  stand: ['...aa....', '..eadd...', '...ddaa..', '...caaaa.', '...ccaabb', '....ccab.', '....e.e..'],
  'fly.0': ['....bb.....', '....abb....', '.aa.aaa....', 'eaddaaaaabb', '..ccccaaab.', '....cc.....', '...........'],
  'fly.1': ['...........', '...........', '.aa........', 'eaddaaaaabb', '..ccaaaaab.', '....aab....', '....bb.....'],
} as const
export const PIGEON_POSES = Object.keys(PIGEONS) as (keyof typeof PIGEONS)[]
export const paintPigeon = (pose: keyof typeof PIGEONS): Pixels => new Pixels(PIGEONS[pose][0].length, 7).map(0, 0, PIGEONS[pose], PIGEON)

const BATS = [
  ['b...........b', 'ab...a.a...ba', '.aabaaaaabaa.', '..aa.aba.aa..', '......b......'],
  ['.............', '.....a.a.....', '..aaaaaaaaa..', '.aabaabaabaa.', 'ab...a.a...ba'],
]
export const paintBat = (picture: number): Pixels => new Pixels(13, 5).map(0, 0, BATS[picture], { a: '#191321', b: '#6a5a80' })

/** A puff of dust, in clear steps. */
export function paintPuff(): Pixels {
  const p = new Pixels(40, 32)
  return p.ellipse(20, 18, 19, 13, '#ffffff50').ellipse(14, 17, 11, 10, '#ffffff60').ellipse(25, 14, 11, 10, '#ffffff60').ellipse(19, 13, 8, 7, '#ffffff70')
}
