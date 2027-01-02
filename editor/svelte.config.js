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
    // GitHub Pages serves the editor under the repository's name (/nodegraph): the Pages workflow
    // passes it. Unset elsewhere, so the dev server, local builds and the desktop app use the root.
    // sveltekit docs: https://svelte.dev/docs/kit/adapter-static "This is because the site will be
    // served from `https://your-username.github.io/your-repo-name` rather than from the root."
    paths: {
      base: process.env.BASE_PATH ?? '',
    },
  },
}
