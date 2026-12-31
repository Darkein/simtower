/**
 * Results of the games already played, on disk: a game is pure, so the same code and the same choices give the same result.
 * Each file has the name of all that its result depends on. A number changed in src/data gives other names: nothing has to be emptied,
 * and going back to the former number finds the former results. Everything can be deleted at any time.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import type { Game, Result } from './trial.ts'

const ROOT = new URL('../../', import.meta.url)
const FOLDER = new URL('node_modules/.cache/bots/', ROOT)
export const FOLDER_NAME = fileURLToPath(FOLDER).slice(fileURLToPath(ROOT).length)
const ENTRY = new URL('trial.ts', import.meta.url)
/** Every way to name another file: import, import(), export from. */
const IMPORTS = /\b(?:from|import)\s*\(?\s*(['"])(.+?)\1/g
/** Gone when Node runs the file: what they name is not loaded. */
const TYPE_IMPORTS = /^(?:import|export) type (?:\{[^}]*\}|\* as \w+|\*|\w+) from (['"]).+?\1/gm

const hashOf = (text: string) => createHash('sha256').update(text).digest('hex')

/** The files that a game runs, by their path from the root, with their content. */
export function sourcesOf(entry = ENTRY): Map<string, string> {
  const sources = new Map<string, string>()
  const read = (url: URL) => {
    const name = url.href.slice(ROOT.href.length)
    if (sources.has(name)) return
    const text = readFileSync(url, 'utf8')
    sources.set(name, text)
    for (const [, , path] of text.replace(TYPE_IMPORTS, '').matchAll(IMPORTS)) {
      // The version of a package would have to count too: the simulation has none.
      if (!path.startsWith('.')) throw new Error(`${name} imports ${path}: kept.ts cannot tell when it changes`)
      read(new URL(path, url))
    }
  }
  read(entry)
  return sources
}

/** Changes with any of these files, and with Node. */
export const printSources = () => hashOf(JSON.stringify([process.version, [...sourcesOf()].sort(([a], [b]) => (a < b ? -1 : 1))]))

/** Undefined for a file that is missing, cut short or damaged. */
function readFile(url: URL): Result | undefined {
  try {
    const [checksum, text] = readFileSync(url, 'utf8').split('\n')
    return checksum === hashOf(text) ? (JSON.parse(text) as Result) : undefined
  } catch {
    return undefined
  }
}

export class KeptResults {
  readonly sources = printSources()
  /** Games found on disk. */
  readCount = 0
  private readonly isFresh: boolean
  /** Played or read by this run: the only ones that a fresh one uses. */
  private readonly ofThisRun = new Map<string, Result>()

  constructor(isFresh: boolean) {
    this.isFresh = isFresh
  }

  /** Every choice counts, even one that a later version adds. */
  private nameOf({ kind, seed, place, vocation, onlyRoom, isDemanding, stopDay, ...others }: Game): string {
    const choices = { kind, seed, place, vocation, onlyRoom, isDemanding: Boolean(isDemanding), stopDay, ...others }
    return `${hashOf(JSON.stringify([this.sources, choices]))}.txt`
  }

  private find(game: Game, isRight: (result: Result) => boolean = () => true): Result | undefined {
    const name = this.nameOf(game)
    const known = this.ofThisRun.get(name)
    const result = known ?? (this.isFresh ? undefined : readFile(new URL(name, FOLDER)))
    if (!result || !isRight(result)) return undefined
    if (!known) {
      this.readCount++
      this.ofThisRun.set(name, result)
    }
    return result
  }

  read(game: Game): Result | undefined {
    const { stopDay, ...whole } = game
    if (stopDay === undefined) return this.find(whole)
    // A whole game that was over before the day to stop is the same.
    return this.find(whole, ({ isFinished, day }) => isFinished && day < stopDay) ?? this.find(game)
  }

  keep(game: Game, result: Result): void {
    const name = this.nameOf({ ...game, stopDay: result.stopDay })
    this.ofThisRun.set(name, result)
    const text = JSON.stringify(result)
    try {
      // JSON turns Infinity into null: better play the game again.
      if (!isDeepStrictEqual(JSON.parse(text), result)) throw new Error('JSON changes it')
      mkdirSync(FOLDER, { recursive: true })
      // Under its name once whole only: a run may be stopped, or another one may read it.
      const draft = new URL(`${name}.${process.pid}`, FOLDER)
      writeFileSync(draft, `${hashOf(text)}\n${text}`)
      renameSync(draft, new URL(name, FOLDER))
    } catch (error) {
      console.warn(`This result is not kept: ${String(error)}`)
    }
  }
}
