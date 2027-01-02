import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vitest/config'

// Tauri runs `pnpm dev` itself and loads http://localhost:8443 (src-tauri/tauri.conf.json devUrl):
// its webview wouldn't accept an untrusted certificate, and its pages are a secure context anyway.
// tauri docs: https://v2.tauri.app/reference/environment-variables/ "These environment variables
// are set for each hook command (`beforeDevCommand`, `beforeBuildCommand`, …etc)"
const runByTauri = process.env.TAURI_ENV_PLATFORM !== undefined

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    // Tailwind v4's Vite plugin handles `@import "tailwindcss"` itself; the @tailwindcss/postcss
    // route trips Vite's built-in CSS @import resolver. Must run before SvelteKit.
    tailwindcss(),
    sveltekit(),
    // The dev server over https, so the page is a secure context from any address, not only
    // localhost: saving a lambda's code needs Web Crypto, which exists only in secure contexts. Its
    // certificate and key go to Vite's cache in node_modules, never into git.
    // @vitejs/plugin-basic-ssl docs (README): "A plugin to generate untrusted certificates which
    // still allows to access the page after proceeding a wall with warning."
    ...(runByTauri
      ? []
      : [
          basicSsl(),
        ]),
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
    port: 8443,
    strictPort: true,
  },
  // The library binding is linked from ../bindings/js, so its own dependencies are found only when
  // the first run imports them, and Vite then reloads the page to optimize them, mid-run; optimized
  // at start instead. vite docs (node_modules/vite/dist/node/index.d.ts, optimizeDeps.include):
  // "Force optimize listed dependencies (must be resolvable import paths)."
  optimizeDeps: {
    include: [
      'nodegraph > @ubjs/core',
      'nodegraph > @ubjs/wasm',
    ],
  },
  // The lambda compile worker loads the compiler on demand, a split chunk, which the default
  // 'iife' format can't split off. vite docs (node_modules/vite/dist/node/index.d.ts, worker.format):
  // "Output format for worker bundle" "@default 'iife'"
  worker: {
    format: 'es',
  },
})
