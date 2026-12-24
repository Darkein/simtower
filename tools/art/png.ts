import { crc32, deflateSync } from 'node:zlib'
import type { Picture } from './painted.ts'

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const BYTES_PER_PIXEL = 4

function chunk(type: string, content: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), content])
  const result = Buffer.alloc(body.length + 8)
  result.writeUInt32BE(content.length, 0)
  body.copy(result, 4)
  result.writeUInt32BE(crc32(body), body.length + 4)
  return result
}

/** Each row is stored as is, or as the difference with the row above: flat pixel art compresses best this way. */
function filterRows({ width, height, data }: Picture): Buffer {
  const rowBytes = width * BYTES_PER_PIXEL
  const rows = Buffer.alloc((rowBytes + 1) * height)
  for (let y = 0; y < height; y++) {
    const start = y * rowBytes
    let changed = 0
    for (let i = 0; i < rowBytes; i++) if (y > 0 && data[start + i] !== data[start + i - rowBytes]) changed++
    const usesRowAbove = y > 0 && changed < rowBytes / 2
    const target = y * (rowBytes + 1)
    rows[target] = usesRowAbove ? 2 : 0
    for (let i = 0; i < rowBytes; i++) rows[target + 1 + i] = data[start + i] - (usesRowAbove ? data[start + i - rowBytes] : 0)
  }
  return rows
}

export function encodePng(picture: Picture): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(picture.width, 0)
  header.writeUInt32BE(picture.height, 4)
  header.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(filterRows(picture), { level: 9, memLevel: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
