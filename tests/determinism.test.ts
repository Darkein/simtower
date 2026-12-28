import { readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'vitest'
import { createStressTower } from '../src/data/scenes.ts'
import { TICKS_PER_DAY } from '../src/sim/time.ts'

function hashesOver30Days(seed: number): string[] {
  const simulation = createStressTower(seed)
  const hashes: string[] = []
  for (let day = 0; day < 30; day++) {
    for (let tick = 0; tick < TICKS_PER_DAY; tick++) {
      if (day === 10 && tick === 540) simulation.apply({ type: 'configureShaft', shaft: 0, cars: 3 })
      if (day === 12 && tick === 750) simulation.apply({ type: 'configureShaft', shaft: 4, skippedFloors: [3, 4, 5] })
      if (day === 15 && tick === 540) simulation.apply({ type: 'configureShaft', shaft: 0, cars: 8 })
      simulation.step()
    }
    hashes.push(simulation.hash())
  }
  return hashes
}

test('same seed and commands give the same state every day for 30 days', () => {
  const first = hashesOver30Days(1)
  expect(hashesOver30Days(1)).toEqual(first)
  expect(new Set(first).size).toBe(30)
  expect(hashesOver30Days(2)).not.toEqual(first)
}, 300_000)

test('the simulation uses no clock, native randomness or imprecise math', () => {
  const forbidden = /Math\.(random|sin|cos|tan|exp|log|pow|sqrt)|Date\b|performance|\*\*[^/*]|window|document/
  for (const file of readdirSync('src/sim')) {
    const code = readFileSync(`src/sim/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(code, file).not.toMatch(forbidden)
  }
})
