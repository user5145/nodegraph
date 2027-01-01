<script lang="ts">
import type { Snippet } from 'svelte'

// The sidebar right of the canvas, as tall as it: its sections scroll inside. The bar above the
// canvas draws the line over both.
type Props = {
  children: Snippet
}
let { children }: Props = $props()
</script>

<aside class="sidebar" aria-label="Zoom, export, inputs and blocks">
  <div class="body">
    {@render children()}
  </div>
</aside>

<style>
  .sidebar {
    box-sizing: border-box;
    display: flex;
    flex: none;
    flex-direction: column;
    width: 300px;
    border-left: 1px solid var(--border);
    background: var(--bg);
  }
  /* The column scrolls, not the page: the sidebar keeps the canvas's height. */
  .body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
</style>
