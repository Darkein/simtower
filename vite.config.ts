import { execSync } from 'node:child_process'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'
import { serviceWorker } from './tools/pwa/plugin.ts'

/** A test build has no service worker, unless SERVICE_WORKER=1. */
const hasServiceWorker = (mode: string) => mode !== 'test' || process.env.SERVICE_WORKER === '1'

/** Grows by itself, and leads back to one commit. */
const gameVersion = execSync('git rev-list --count HEAD', { encoding: 'utf8' }).trim()

export default defineConfig(({ mode }) => ({
  /** Relative addresses: GitHub Pages serves the game from a subfolder. */
  base: './',
  define: { __GAME_VERSION__: JSON.stringify(gameVersion) },
  plugins: [vue(), serviceWorker(hasServiceWorker(mode))],
  worker: { format: 'es' },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120_000 },
}))
