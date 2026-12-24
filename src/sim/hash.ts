/** 32-bit FNV-1a over the raw bytes of every buffer. */
export function hashBuffers(buffers: ArrayBufferView[]): string {
  let hash = 0x811c9dc5
  for (const buffer of buffers) {
    const bytes = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
    for (let index = 0; index < bytes.length; index++) {
      hash = Math.imul(hash ^ bytes[index], 0x01000193)
    }
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}
