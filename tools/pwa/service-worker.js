/**
 * Lets the installed game start without connection. `plugin.ts` fills in the version and the files of the build, each with its SHA-256.
 *
 * - One cache per version, complete before the version can be used: files of two versions are never mixed.
 * - Files named after their content never change: the cache answers first. The page and the icons come from the network, then from the cache.
 * - Only the files of this build are answered: the preview, served from a subfolder, is left alone.
 */
const VERSION = '__VERSION__'
const FILES = __FILES__
const FOLDER = new URL(self.registration.scope).pathname
const CACHE_PREFIX = `tower-game:${FOLDER}:`
const CACHE = CACHE_PREFIX + VERSION
const NETWORK_TIMEOUT_MS = 2500

const isNamedAfterContent = (file) => /^(assets|art)\//.test(file)
const urlOf = (file) => new URL(file, self.registration.scope).href
/** The page shares its origin with other games and with the preview. */
const ownCaches = async () => (await caches.keys()).filter((name) => name.startsWith(CACHE_PREFIX))

async function isIntact(response, file) {
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('') === FILES[file]
}

async function download() {
  const cache = await caches.open(CACHE)
  const stores = await Promise.all((await ownCaches()).map((name) => caches.open(name)))
  await Promise.all(Object.keys(FILES).map(async (file) => {
    const url = urlOf(file)
    for (const store of stores) {
      const kept = await store.match(url)
      if (kept && (await isIntact(kept, file))) return cache.put(url, kept)
    }
    const response = await fetch(url, { cache: isNamedAfterContent(file) ? 'default' : 'no-cache' })
    // The site may still be publishing: the browser tries again at the next visit.
    if (!response.ok || !(await isIntact(response, file))) throw new Error(`${file} does not belong to this version`)
    return cache.put(url, response)
  }))
}

async function removeOtherVersions() {
  const others = (await ownCaches()).filter((name) => name !== CACHE)
  await Promise.all(others.map((name) => caches.delete(name)))
}

const fromCache = async (file) => (await caches.open(CACHE)).match(urlOf(file))

async function cacheFirst(request, file) {
  return (await fromCache(file)) ?? fetch(request)
}

async function networkFirst(request, file) {
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS))
  const response = await Promise.race([fetch(request, { cache: 'no-cache' }).catch(() => undefined), timeout])
  return response?.ok ? response : ((await fromCache(file)) ?? fetch(request))
}

self.addEventListener('install', (event) => event.waitUntil(download()))
self.addEventListener('activate', (event) => event.waitUntil(removeOtherVersions().then(() => self.clients.claim())))
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(FOLDER)) return
  const file = url.pathname.slice(FOLDER.length) || 'index.html'
  if (!Object.hasOwn(FILES, file)) return
  event.respondWith(isNamedAfterContent(file) ? cacheFirst(request, file) : networkFirst(request, file))
})
self.addEventListener('message', ({ data, ports }) => {
  if (data === 'version') ports[0].postMessage(VERSION)
  if (data === 'activate') void self.skipWaiting()
})
