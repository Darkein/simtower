/**
 * Lets the installed game start without connection. `plugin.ts` fills in the version and the files of the build, each with its SHA-256.
 *
 * - One cache per version, complete before the version can be used: files of two versions are never mixed.
 * - Files named after their content never change: the cache answers first. The page and the icons come from the network, then from the cache.
 * - Only the files of this build are answered: the preview, served from a subfolder, is left alone.
 */
const VERSION = '9ef1a525830d'
const FILES = {"art/parts-0.aa4c43f8.png":"aa4c43f8185e4660bd5f018615b81e60ec77683f64f5cfba1c86e30a4c7227eb","art/people-0.1782a330.png":"1782a330840fd0d3ec6799ab7ffc429f7155d260a090226ad676f6980f486a14","art/people-1.919fbc84.png":"919fbc8430ffb0daa06fb054d34c4b4ab87486b4318be92cacd63f4488601c0f","art/people-2.dce0f161.png":"dce0f1611a160b850f8c592a2c51a091654b085c5c8d352443127b67fd0e37e0","art/places-0.85cacbf7.png":"85cacbf7876f99ade0e35584be48a9e2206e3b0bee12a231bc80b73de1aeaaf0","art/places-1.39c8d538.png":"39c8d53890219ef5d2ff44933dfd9353ecdde77be380e76f6d9ca53a8f369aed","art/places-2.371374f8.png":"371374f86407d45d46bcde6ed4e190e3eb38fa519004dc1435c64d9135717568","art/places-3.13e03111.png":"13e031116b16bba67beced22bbe56a2252f4bb8db5e9d3dfe82154a740e631be","art/places-4.3595a690.png":"3595a6909d9861a64f7333df5dd564d0a63d99cbc140ac9736f5d891c97b9ffd","art/rooms-0.0a48f5ed.png":"0a48f5eda420975d32e19b89d4fd1ada8768718b3909915e894655763ec55b26","art/rooms-1.f15763b2.png":"f15763b26f704ffcd081b966f9980618063e86839194a8b68a866c41c19e4f02","art/rooms-2.26bbc28d.png":"26bbc28d61693971b550389088f58d61ea1b0af29c887c0d7e56cf16f22d2694","art/rooms-3.20b0211c.png":"20b0211cd7392500b25de173fd035ff3697946ec286f847dbc698a83b8b7c822","assets/CanvasPool-BkOoAhlF.js":"81b48451de3dc67ae543b6550adfd66ecbd23c6ac620b210ee195569fb2443a8","assets/CanvasRenderer-Q7yXWKhF.js":"b423d0560a641a805357945b4e361c5e42f8b3cd79547d177564091b1e728327","assets/Geometry-CkZrL0sl.js":"576e7906e053edb389a18f83362d8ba5630d97514482ed5257eff5a442e30025","assets/Graphics-BHp2qa5P.js":"e5c2f136f242bab7fc51e1fa976e292d874a7ba15579fae7b9d0664b7e16726b","assets/RenderTargetSystem-05xriej9.js":"66d5cfbd396a72fc0c4b1c1a8c95296f8040e87d1b000935d7cc0a712fea98f0","assets/WebGLRenderer-D978PSyp.js":"cafc979a03dea913035cd19bb3b568472edd4c9dcd8dbb7457327f9d12d4e8ab","assets/WebGPURenderer-CtGjn8Wb.js":"01e9f26f717d9e4839bc8c419f3cf490c193115b9c7e1d90e464d5f1e6fe6845","assets/atlas-1b3lcnCj.json":"1620e96823326841b6c11bc56f200be345f1334f698d6b6e7934e8c6b2347c06","assets/browserAll-BGGZWfD6.js":"65d1bf01432db4af542b0c2a1abcc099160e49a75944b213f808081dbbce6ce0","assets/cabin-CuqQva_q.ttf":"a16576e6cec01cf994c46838ed1c17ffdb62cf6da8430edfbcb011f57dd62457","assets/canvasUtils-6cyoeIv5.js":"bd724cd4706d6336d7b9f5d4f7ea91d021603d8af51e8614d870765bdc66e788","assets/colorToUniform-Bb5e3Mhf.js":"d9c4d11867557570837857b5385c1b2bbe39a0ea1b2e3b9d490090e2912d829d","assets/getTexelRangeBoxes-C2Stvh7-.js":"2c2d6372e62950b288e8b4b9a5109611bb1351489ddd6024bdf0a8a05dacef99","assets/getTextureBatchBindGroup-B8U4Y1G8.js":"8774475a5805e0779d96aba6c844fd3fd3b9e7a0578a5debc26e70ef0ac1fe6a","assets/index-Ba0o5aod.js":"0eaf4dbf60ebc48bdacf912043f020ed96cb18608e46168e0b0e61dcadd18f9f","assets/index-TZPpV7E2.css":"7700638ede517a3534b571200c88bb9569fe09aad6ae70a266f3b9e3df699e5a","assets/init-5vunqtna.js":"b6956a26d32504658619263c21badcdeca7ccbcd57cd59c0cfb890d418b8062c","assets/init-C6aUDQR8.js":"0cfedc7c1f2314893a2ee25beb95291bf0a77a29f7f786f939c8a288108eac7a","assets/leather-day-Bpmu-WdK.webp":"7b9c6d9665e5af85111ab765136bfca37c13b72d9627ff47112d85a282e5072e","assets/leather-night-DGFLsOlN.webp":"acd6def6e6a3678a99a25d3ae7227a75e029c05c764e19a8464428b7429248cf","assets/libre-caslon-condensed-D7oQ6gL0.ttf":"b73d8ad2f728d7be5276073055cc2b50e90fd3a76bd03d5b4c1660162e613a79","assets/libre-caslon-display-B8BxgKtu.ttf":"2340c497181e9446fcbb235e1c3780558dc62879ffe0ef47906d3f7f35cf5f35","assets/localUniformBit-te8corPP.js":"deaa41176925f68766aca0b6794d91d21a9e1446ea8eb4ad4f5fae58975f8942","assets/noiseWorker-Bw2CuMrS.js":"551b4a9ae6b265be7f0fe581db5a3c2c6df5b69952efe11afeef6831da9af489","assets/paper-day-BF9q9Icy.webp":"2ca11bbe27f558b3160b43a914954c656b409d4f5f6b19707b4e93d5a33a5dde","assets/paper-night-BoGzrKNZ.webp":"9f4dc774833ef753e57fccd541fcc555966b5612578abf0656955e216ae970b9","assets/place-city-nrZD9yz5.png":"62ad51f65d3a5cf6d7081b505b78faf3f133146a105c2b125c6aa49d7d4f08ae","assets/place-desert-CxgXVbID.png":"0921060570ac1446a7bf794cfaaca08f1d282d73e1cdb1f40af23730210be4dd","assets/place-mountain-TS-VPCMh.png":"8d8ce09333b5fc44a6d15dff355bc76cfd949397bdf80c2385eab0704f87f0f0","assets/place-oldTown-Ber_-JW0.png":"3a6aa29d05a1afbd8d159fdfc93b1d25caa019c77e65c8b88240adbd0f5b1ffd","assets/place-sea-Duo0Lsei.png":"993682568ba753cc31c56782f4a5ae93f0d4428cd092695bc54a6abd274b8b21","assets/simWorker-BkmVxlFR.js":"e88d6ae999799b6972c8d55f9e73af5b3173592024b9a2fbc741c8b5ab18bb58","assets/walnut-day-CCSMHO9p.webp":"df9abed33209bb22d842eefe43e75690d2be535981967028d19f9ba02566a753","assets/walnut-flat-day-ChfT3kSk.webp":"779ce93c5430f2b13e7fbd1fc3fd8e45fcde3c00f8c8dc0135a24a35dbd490cc","assets/walnut-flat-night-B3co6aaZ.webp":"86c65d035770649a3bdf2eb7034bd0556ec824fcb2308972c20612bfebe65980","assets/walnut-night-C8BTyoC3.webp":"3ba026dd4b00b7e3feb466fe5487f2a91ad1d3e59ebe94db5259158f2568c30e","assets/webworkerAll-013_EsYI.js":"7bb567674e8bbf205f612ad2953c5269b49fb8d1ebc836920037ff91874a4b20","icons/apple-touch-icon.png":"cc5d1d03c42290f333db5a8591e15cf8b94c5531ab646afee7e54d0d2b41f0d6","icons/icon-192.png":"5d5ce1e9947687bc609fe51ac4449fd5a4c4260dd07b47496d9b602b9a53c8a7","icons/icon-48.png":"ac4d1034e70c060d6097c6a8d038037290fa39f44e24ec0922d21e861d5ee552","icons/icon-512.png":"05499f72a7316d46fe986af8845f61f99ba4f504df4c6a7b2cea8616314bc03e","icons/maskable-192.png":"9e023fcc6c4e043e228b0139f433882b29052cc84120cd3e1295128c2148239d","icons/maskable-512.png":"760fcb602515a6781f4ab188ee816564b1d47040d3eeb798f0139ac16f1314dc","index.html":"4830495c08d4330ff5af458bcc013f07cc95e70998a7e04df1529928a237b23a","manifest.webmanifest":"84b4d2df2b8aad961c2654c176335f517f0a971805911cae11b67a359de8067c"}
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
