import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'
import { serviceWorker } from './tools/pwa/plugin.ts'

/** A test build has no service worker, unless SERVICE_WORKER=1. */
const hasServiceWorker = (mode: string) => mode !== 'test' || process.env.SERVICE_WORKER === '1'

export default defineConfig(({ mode }) => ({
  /** Relative addresses: GitHub Pages serves the game from a subfolder. */
  base: './',
  plugins: [vue(), serviceWorker(hasServiceWorker(mode))],
  worker: { format: 'es' },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120_000 },
}))
