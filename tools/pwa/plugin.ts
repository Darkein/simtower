import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

const WORKER_FILE = 'sw.js'
const NOT_CACHED = /(^|\/)\.|\.txt$|^sw\.js$/
const VERSION_MARK = '__VERSION__'
const PREVIEW_MODE = 'apercu'

const sha256 = (content: string | Buffer) => createHash('sha256').update(content).digest('hex')

/**
 * Writes the service worker once every file of the build is there, with the list of these files.
 * The page of the build carries the same version, in its `version` meta.
 */
export function serviceWorker(isEnabled: boolean): Plugin {
  let config: ResolvedConfig
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved: (resolved) => {
      config = resolved
    },
    writeBundle() {
      if (!isEnabled) return
      const folder = resolve(config.root, config.build.outDir)
      if (config.mode === PREVIEW_MODE) renameApp(join(folder, 'manifest.webmanifest'))
      const files = readdirSync(folder, { recursive: true, encoding: 'utf8' })
        .filter((file) => statSync(join(folder, file)).isFile())
        .map((file) => file.split(sep).join('/'))
        .filter((file) => !NOT_CACHED.test(file))
        .sort()
      const hashes = Object.fromEntries(files.map((file) => [file, sha256(readFileSync(join(folder, file)))]))
      const version = sha256(JSON.stringify(hashes)).slice(0, 12)

      const page = join(folder, 'index.html')
      const html = readFileSync(page, 'utf8').replace(VERSION_MARK, version)
      writeFileSync(page, html)
      hashes['index.html'] = sha256(html)
      const worker = readFileSync(join(import.meta.dirname, 'service-worker.js'), 'utf8')
      writeFileSync(join(folder, WORKER_FILE), worker.replace(VERSION_MARK, version).replace('__FILES__', JSON.stringify(hashes)))
    },
  }
}

/** Installed side by side, the game and its preview must not look the same. */
function renameApp(file: string): void {
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as { name: string; short_name: string }
  manifest.name += ' (aperçu)'
  manifest.short_name = 'Aperçu'
  writeFileSync(file, JSON.stringify(manifest))
}
