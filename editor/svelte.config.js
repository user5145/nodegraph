import adapter from '@sveltejs/adapter-static'
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte'

/** @type {import('@sveltejs/kit').Config} */
export default {
  // Run the Vite/PostCSS pipeline (incl. Tailwind) on component <style> blocks
  // so `@apply` and Tailwind directives work inside .svelte files too.
  preprocess: vitePreprocess(),
  kit: {
    // adapter-static + a fallback page builds a client-only SPA with no Node server: the files a
    // static host serves and the desktop app wraps. SSR is off in src/routes/+layout.ts.
    adapter: adapter({
      fallback: 'index.html',
    }),
  },
}
