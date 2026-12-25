/**
 * Lets the installed game start without connection. `plugin.ts` fills in the version and the files of the build, each with its SHA-256.
 *
 * - One cache per version, complete before the version can be used: files of two versions are never mixed.
 * - Files named after their content never change: the cache answers first. The page and the icons come from the network, then from the cache.
 * - Only the files of this build are answered: the preview, served from a subfolder, is left alone.
 */
const VERSION = '1065e06eb89c'
const FILES = {"art/parts-0.81aa71da.png":"81aa71da54e1c7237997a124d04fd628588512468e0487773dace898b5758cac","art/people-0.4ed2b7c3.png":"4ed2b7c3ab100b7d09bc3d6e66329dca60f20258aac822f66b450b4eeec01674","art/people-1.d5aea410.png":"d5aea4109b30ab0d29cbdf218ba7b112e9a7ba2d5421545db41471182a4306d3","art/places-0.3e683908.png":"3e6839088e0c7fc5b3376579793b03cb5918dcbe16525fdca65969c2639fb087","art/places-1.bb41fb02.png":"bb41fb026fb720c16fc85664f3fdbae507c09104e570108d8203f660d80ecae1","art/places-2.25b80c51.png":"25b80c51473a3becdbc989d2e829ce3f4da6680e03afa22141f2ef918ebdd8fb","art/rooms-0.a2d8bbea.png":"a2d8bbea4a1e2ff16f92dc2c4910137adf5864b9241c25167fe08daa8273f8dc","art/rooms-1.68c71bf6.png":"68c71bf6a17c02f107c5a4df64882f8ea124f96fec93ff185ac31f889e0b40e7","assets/CanvasPool-BkOoAhlF.js":"81b48451de3dc67ae543b6550adfd66ecbd23c6ac620b210ee195569fb2443a8","assets/CanvasRenderer-Q7yXWKhF.js":"b423d0560a641a805357945b4e361c5e42f8b3cd79547d177564091b1e728327","assets/Geometry-CkZrL0sl.js":"576e7906e053edb389a18f83362d8ba5630d97514482ed5257eff5a442e30025","assets/Graphics-BHp2qa5P.js":"e5c2f136f242bab7fc51e1fa976e292d874a7ba15579fae7b9d0664b7e16726b","assets/RenderTargetSystem-05xriej9.js":"66d5cfbd396a72fc0c4b1c1a8c95296f8040e87d1b000935d7cc0a712fea98f0","assets/WebGLRenderer-D978PSyp.js":"cafc979a03dea913035cd19bb3b568472edd4c9dcd8dbb7457327f9d12d4e8ab","assets/WebGPURenderer-CtGjn8Wb.js":"01e9f26f717d9e4839bc8c419f3cf490c193115b9c7e1d90e464d5f1e6fe6845","assets/atlas-8gCzOmeG.json":"87635d08b72e99b4da89d519c9028d4ef7564e8770a4321c9e732dd802f4c5b1","assets/browserAll-BGGZWfD6.js":"65d1bf01432db4af542b0c2a1abcc099160e49a75944b213f808081dbbce6ce0","assets/cabin-CuqQva_q.ttf":"a16576e6cec01cf994c46838ed1c17ffdb62cf6da8430edfbcb011f57dd62457","assets/canvasUtils-6cyoeIv5.js":"bd724cd4706d6336d7b9f5d4f7ea91d021603d8af51e8614d870765bdc66e788","assets/colorToUniform-Bb5e3Mhf.js":"d9c4d11867557570837857b5385c1b2bbe39a0ea1b2e3b9d490090e2912d829d","assets/getTexelRangeBoxes-C2Stvh7-.js":"2c2d6372e62950b288e8b4b9a5109611bb1351489ddd6024bdf0a8a05dacef99","assets/getTextureBatchBindGroup-B8U4Y1G8.js":"8774475a5805e0779d96aba6c844fd3fd3b9e7a0578a5debc26e70ef0ac1fe6a","assets/index-BQFjcOJm.css":"1f03e61380dd945c4e70273d978782bf3a1d4cfc792c736541a896147c366ac6","assets/index-PkGbqJvJ.js":"bc6cf742f4aa879a94c263908d6386be8e80b9e32182298dedc0e693817bb7f6","assets/init-5vunqtna.js":"b6956a26d32504658619263c21badcdeca7ccbcd57cd59c0cfb890d418b8062c","assets/init-C6aUDQR8.js":"0cfedc7c1f2314893a2ee25beb95291bf0a77a29f7f786f939c8a288108eac7a","assets/leather-day-Bpmu-WdK.webp":"7b9c6d9665e5af85111ab765136bfca37c13b72d9627ff47112d85a282e5072e","assets/leather-night-DGFLsOlN.webp":"acd6def6e6a3678a99a25d3ae7227a75e029c05c764e19a8464428b7429248cf","assets/libre-caslon-condensed-D7oQ6gL0.ttf":"b73d8ad2f728d7be5276073055cc2b50e90fd3a76bd03d5b4c1660162e613a79","assets/libre-caslon-display-B8BxgKtu.ttf":"2340c497181e9446fcbb235e1c3780558dc62879ffe0ef47906d3f7f35cf5f35","assets/localUniformBit-te8corPP.js":"deaa41176925f68766aca0b6794d91d21a9e1446ea8eb4ad4f5fae58975f8942","assets/noiseWorker-DY-zGx5U.js":"a92c6a0272335984a98d833265750224531bc93f856806d3fe21650433184142","assets/paper-day-BF9q9Icy.webp":"2ca11bbe27f558b3160b43a914954c656b409d4f5f6b19707b4e93d5a33a5dde","assets/paper-night-BoGzrKNZ.webp":"9f4dc774833ef753e57fccd541fcc555966b5612578abf0656955e216ae970b9","assets/place-city-BQN_6jDP.png":"39b47bde8df3b10cff32589002802cbd975ea4fd138f245c3c59daad30187f1f","assets/place-mountain-DTsML53y.png":"6ed3a741048d459b74811449bd444167ed2a6054c1c7207c630472932df28101","assets/place-sea-DsGOyWOL.png":"e2281c15c8e080e9af8b36d0c112920aff486cb094269fc665e582d835fe356f","assets/simWorker-pzQweURN.js":"532ac7827b43e10faace74606c679e472cabc67b67d9917841160d6f106658e4","assets/walnut-day-CCSMHO9p.webp":"df9abed33209bb22d842eefe43e75690d2be535981967028d19f9ba02566a753","assets/walnut-flat-day-ChfT3kSk.webp":"779ce93c5430f2b13e7fbd1fc3fd8e45fcde3c00f8c8dc0135a24a35dbd490cc","assets/walnut-flat-night-B3co6aaZ.webp":"86c65d035770649a3bdf2eb7034bd0556ec824fcb2308972c20612bfebe65980","assets/walnut-night-C8BTyoC3.webp":"3ba026dd4b00b7e3feb466fe5487f2a91ad1d3e59ebe94db5259158f2568c30e","assets/webworkerAll-013_EsYI.js":"7bb567674e8bbf205f612ad2953c5269b49fb8d1ebc836920037ff91874a4b20","icons/apple-touch-icon.png":"cc5d1d03c42290f333db5a8591e15cf8b94c5531ab646afee7e54d0d2b41f0d6","icons/icon-192.png":"5d5ce1e9947687bc609fe51ac4449fd5a4c4260dd07b47496d9b602b9a53c8a7","icons/icon-48.png":"ac4d1034e70c060d6097c6a8d038037290fa39f44e24ec0922d21e861d5ee552","icons/icon-512.png":"05499f72a7316d46fe986af8845f61f99ba4f504df4c6a7b2cea8616314bc03e","icons/maskable-192.png":"9e023fcc6c4e043e228b0139f433882b29052cc84120cd3e1295128c2148239d","icons/maskable-512.png":"760fcb602515a6781f4ab188ee816564b1d47040d3eeb798f0139ac16f1314dc","index.html":"f9de40ce4004af32794e1d60712b169df3e1d1611b309663fa24b777635f445a","manifest.webmanifest":"1ab5af93489cc6131eb5b09344ded21dad3a12a95fc95e25ac547a54d8b0ef17"}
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
