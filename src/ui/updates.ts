import { ref } from 'vue'

const CHECK_INTERVAL_MS = 60 * 60 * 1000
/** Written by tools/pwa/plugin.ts. The mark is still there in a build without service worker. */
const VERSION_MARK = '__VERSION__'
const pageVersion = document.querySelector<HTMLMetaElement>('meta[name="version"]')!.content

/** The number shown to the player. */
export const gameVersion = __GAME_VERSION__

/** A newer version is here, complete, and waits for the player. */
export const isUpdateReady = ref(false)

let waiting: ServiceWorker | undefined

function versionOf(worker: ServiceWorker): Promise<string> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = ({ data }: MessageEvent<string>) => resolve(data)
    worker.postMessage('version', [port2])
  })
}

export function applyUpdate(): void {
  waiting?.postMessage('activate')
}

/** The page came from the network, already in the new version: its files can be kept without a word. */
async function meet(worker: ServiceWorker): Promise<void> {
  waiting = worker
  if ((await versionOf(worker)) === pageVersion) applyUpdate()
  else isUpdateReady.value = true
}

const untilVisible = () => new Promise<void>((resolve) => {
  if (!document.hidden) resolve()
  else document.addEventListener('visibilitychange', () => resolve(), { once: true })
})

/** Installs the game in the browser, then follows its new versions. The old files are gone once a new version is active: every page starts again. */
export async function followUpdates(save: () => Promise<void>): Promise<void> {
  if (pageVersion === VERSION_MARK || !('serviceWorker' in navigator)) return
  const container = navigator.serviceWorker
  container.addEventListener('controllerchange', async () => {
    if (!container.controller || (await versionOf(container.controller)) === pageVersion) return
    await save()
    await untilVisible()
    location.reload()
  })
  try {
    const registration = await container.register('./sw.js', { updateViaCache: 'none' })
    const follow = (worker: ServiceWorker) => worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && registration.active) void meet(worker)
    })
    if (registration.waiting) void meet(registration.waiting)
    if (registration.installing) follow(registration.installing)
    registration.addEventListener('updatefound', () => registration.installing && follow(registration.installing))
    const check = () => void registration.update().catch(() => undefined)
    setInterval(check, CHECK_INTERVAL_MS)
    document.addEventListener('visibilitychange', () => !document.hidden && check())
  } catch (error) {
    console.warn('The game will not start without connection', error)
  }
}
