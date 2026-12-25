/** The preview is served beside the game, from the same origin: its games and its settings stay apart. */
const isPreview = location.pathname.includes('/apercu/')

export const storageName = (name: string) => (isPreview ? `${name}-apercu` : name)
