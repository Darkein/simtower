/** The installed game: can be installed, starts without connection, moves to a new version with a game under way, and leaves the preview alone. */
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { chromium, type Page } from '@playwright/test'
import { build } from 'vite'

const PORT = Number(process.env.TEST_PORT ?? 4179)
const SITE = `http://localhost:${PORT}/simtower/`
const PREVIEW = `${SITE}apercu/`
const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
}

/** The same game twice: only the names of its files differ, which makes two versions. */
process.env.SERVICE_WORKER = '1'
const temporary = mkdtempSync(join(tmpdir(), 'tower-game-'))
const [versionA, versionB] = [join(temporary, 'a'), join(temporary, 'b')]
await build({ mode: 'test', logLevel: 'error', build: { outDir: versionA, emptyOutDir: true } })
await build({ mode: 'test', logLevel: 'error', build: { outDir: versionB, emptyOutDir: true, minify: false } })

/** Like GitHub Pages: two folders, ten minutes of browser cache, nothing left of the version before. */
let published: { game?: string; preview?: string } = { game: versionA }
const server = createServer(({ url }, response) => {
  const path = new URL(url!, SITE).pathname
  const isPreview = path.startsWith('/simtower/apercu/')
  const folder = isPreview ? published.preview : published.game
  const file = folder && join(folder, path.slice(isPreview ? '/simtower/apercu/'.length : '/simtower/'.length) || 'index.html')
  if (!file || !existsSync(file) || !statSync(file).isFile()) response.writeHead(404).end()
  else response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(readFileSync(file))
}).listen(PORT)

const context = await chromium.launchPersistentContext(join(temporary, 'profile'), { channel: 'chrome', headless: true })
const errors: string[] = []
const open = async (address: string): Promise<Page> => {
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(address)
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
  return page
}
const isLoaded = (page: Page) => page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
const versionOf = (page: Page) => page.locator('meta[name="version"]').getAttribute('content')
const tickOf = async (page: Page) => (await page.evaluate(() => window.testApi.state())).tick
const cacheNames = (page: Page) => page.evaluate(() => caches.keys())

const page = await open(SITE)
await isLoaded(page)
const devtools = await context.newCDPSession(page)
assert.deepEqual((await devtools.send('Page.getInstallabilityErrors')).installabilityErrors, [])
const first = await versionOf(page)

await page.evaluate((text) => window.testApi.game.importText(text), readFileSync('sauvegardes/avant-2-etoiles.json', 'utf8'))
const openLastGame = async () => {
  await isLoaded(page)
  await page.locator('[data-test="continue"]').click()
  await page.waitForFunction(() => window.testApi.game.status.value !== undefined)
}
const reopen = async () => {
  await page.reload()
  await openLastGame()
}
await context.setOffline(true)
await reopen()
assert.equal(await versionOf(page), first, 'the game starts without connection')
await context.setOffline(false)

await page.evaluate(() => window.testApi.setSpeed(6))
published = { game: versionB }
await page.evaluate(async () => (await navigator.serviceWorker.ready).update())
const button = page.locator('[data-test="strip-update-action"]')
await button.waitFor()
assert.equal((await cacheNames(page)).length, 2, 'the old version stays whole until the new one is used')
const playedUntil = await tickOf(page)
await button.click()
await page.waitForFunction((old) => document.querySelector<HTMLMetaElement>('meta[name="version"]')?.content !== old, first)
await openLastGame()
assert.ok((await tickOf(page)) >= playedUntil, 'the game under way goes on in the new version')
assert.equal((await cacheNames(page)).length, 1, 'the old version is gone')

published = { game: versionB, preview: versionA }
const preview = await open(PREVIEW)
await isLoaded(preview)
await preview.waitForFunction((scope) => navigator.serviceWorker.controller?.scriptURL === `${scope}sw.js`, PREVIEW)
assert.equal(await versionOf(preview), first)
assert.equal(await preview.evaluate(() => window.testApi.game.ui.dialog), 'title', 'the preview does not touch the game of the player')
assert.equal((await cacheNames(preview)).length, 2, 'each one keeps its own files')

await context.close()
server.closeAllConnections()
server.close()
rmSync(temporary, { recursive: true, force: true })
assert.deepEqual(errors, [])
console.log('installation: everything passed')
