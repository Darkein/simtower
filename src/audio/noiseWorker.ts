import { crickets, fountain, murmur, plainNoise, rainOnGlass, type Recording } from './noises.ts'

export type Noises = Record<'plain' | 'crowd' | 'rain' | 'crickets' | 'fountain', Recording>

/** Computes the long noises beside the page: they would block it for a fifth of a second. */
onmessage = ({ data: sampleRate }: MessageEvent<number>) => {
  const noises: Noises = { plain: plainNoise(sampleRate), crowd: murmur(), rain: rainOnGlass(), crickets: crickets(), fountain: fountain() }
  const transfer = Object.values(noises).flatMap(({ channels }) => channels.map(({ buffer }) => buffer))
  postMessage(noises, { transfer })
}
