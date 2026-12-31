/** The preview is served beside the game, from the same origin: its games and its settings stay apart. */
export const isPreview = globalThis.location?.pathname.includes('/apercu/') ?? false

export const storageName = (name: string) => (isPreview ? `${name}-apercu` : name)
