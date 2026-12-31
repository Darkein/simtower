/** Plays the games of the balance run on several threads, except those already known. */
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { PLACES } from '../../src/data/places.ts'
import { printSources, type KeptResults } from './kept.ts'
import { lastDayOf, play, type Game, type Result } from './trial.ts'

/** Leaves a few cores to the rest of the computer. */
export const THREADS = Number(process.env.BOT_THREADS) || Math.max(1, Math.min(8, availableParallelism() - 2))

interface Order {
  game: Game
  /** Others wait for it. */
  isFirst: boolean
  resolve: (result: Result) => void
  reject: (error: unknown) => void
}
interface Answer {
  result: Result
  sources: string
}

/** The longest first: the last thread must not start one when the others are done. */
const lengthOf = ({ game, isFirst }: Order) => (isFirst ? 1000 : 0) + lastDayOf(game) + (PLACES[game.place].heat ? 1 : 0)

export class Players {
  playedCount = 0
  private readonly kept: KeptResults
  private readonly orders: Order[] = []
  private readonly workers: Worker[] = []
  private readonly free: Worker[] = []
  private readonly current = new Map<Worker, Order>()

  constructor(kept: KeptResults) {
    this.kept = kept
  }

  async play(game: Game, isFirst: boolean): Promise<Result> {
    const known = this.kept.read(game)
    if (known) return known
    const result = await new Promise<Result>((resolve, reject) => {
      this.orders.push({ game, isFirst, resolve, reject })
      // Once all the orders of this moment are there: the longest must come first.
      setImmediate(() => this.dispatch())
    })
    this.playedCount++
    return result
  }

  close(): void {
    for (const worker of this.workers) void worker.terminate()
  }

  private dispatch(): void {
    this.orders.sort((a, b) => lengthOf(b) - lengthOf(a))
    while (this.orders.length > 0) {
      if (this.free.length === 0 && this.workers.length < THREADS) this.hire()
      const worker = this.free.pop()
      if (!worker) return
      const order = this.orders.shift()!
      this.current.set(worker, order)
      worker.postMessage(order.game)
    }
  }

  private hire(): void {
    const worker = new Worker(new URL(import.meta.url))
    this.workers.push(worker)
    this.free.push(worker)
    worker.on('error', (error) => this.current.get(worker)?.reject(error))
    worker.on('message', ({ result, sources }: Answer) => {
      const { game, resolve, reject } = this.current.get(worker)!
      if (sources !== this.kept.sources) return reject(new Error('The code changed while this run was starting: start it again'))
      this.kept.keep(game, result)
      this.free.push(worker)
      resolve(result)
      this.dispatch()
    })
  }
}

if (!isMainThread) {
  // Read once this thread has loaded them: the same print as in the main thread proves that it plays the code that the results are kept for.
  const sources = printSources()
  parentPort!.on('message', (game: Game) => parentPort!.postMessage({ result: play(game), sources } satisfies Answer))
}
