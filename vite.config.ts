import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  /** Relative addresses: GitHub Pages serves the game from a subfolder. */
  base: './',
  plugins: [vue()],
  worker: { format: 'es' },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 120_000 },
})
