import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    // Tailwind v4's Vite plugin handles `@import "tailwindcss"` itself; the @tailwindcss/postcss
    // route trips Vite's built-in CSS @import resolver. Must run before SvelteKit.
    tailwindcss(),
    sveltekit(),
  ],
  // Tauri expects a fixed dev server URL (see src-tauri/tauri.conf.json devUrl).
  clearScreen: false,
  // Component tests mount real Svelte components, which needs the CLIENT build of Svelte.
  // Without the browser condition, Node resolution hands Vitest the SSR build and mount()
  // fails ("lifecycle_function_unavailable"). Guarded so only test runs are affected —
  // dev/build resolution is untouched.
  resolve: process.env.VITEST
    ? {
        conditions: [
          'browser',
        ],
      }
    : undefined,
  // Default environment stays `node` (fast, and the pure logic tests don't need a DOM). Files that
  // render components opt in with a `// @vitest-environment jsdom` docblock.
  server: {
    port: 5173,
    strictPort: true,
  },
  // The lambda compile worker loads the compiler on demand, a split chunk, which the default
  // 'iife' format can't split off. vite docs (node_modules/vite/dist/node/index.d.ts, worker.format):
  // "Output format for worker bundle" "@default 'iife'"
  worker: {
    format: 'es',
  },
})
