/** A drawing in text: one letter per pixel, "." for nothing. Each letter gets its colour when it is painted. */
export interface PixelMap {
  rows: readonly string[]
  /** What the numbers mean is said above each group of maps. */
  numbers: readonly number[]
  /** `behind` or `onFloor`. */
  flag: string | undefined
}

export type Maps = Readonly<Record<string, PixelMap>>

/** Reads maps written one after the other, each under a line "@name number number flag". */
export function parseMaps(text: string): Maps {
  const maps: Record<string, PixelMap> = {}
  for (const block of text.trimStart().split(/^@/m).slice(1)) {
    const [title, ...rows] = block.replace(/\n+$/, '').split('\n')
    const [name, ...words] = title.trim().split(' ')
    maps[name] = {
      rows,
      numbers: words.map(Number).filter((number) => !Number.isNaN(number)),
      flag: words.find((word) => Number.isNaN(Number(word))),
    }
  }
  return maps
}

export function mapNamed(maps: Maps, name: string): PixelMap {
  const map = maps[name]
  if (!map) throw new Error(`No map named ${name}`)
  return map
}
