<script lang="ts">
import Button from '$lib/ui/Button.svelte'

// How far the canvas is zoomed, on a button that puts it back at 100%, with how to zoom and pan.
type Props = {
  /** 1 is 100%. */
  zoom: number
  onreset: () => void
}
let { zoom, onreset }: Props = $props()

const percent = $derived(Math.round(zoom * 100))
</script>

<section class="zoom" aria-label="Zoom">
  <Button type="button" variant="secondary" aria-label="Zoom {percent}%: reset to 100%" title="Reset to 100%" onclick={onreset}>
    {percent}%
  </Button>
  <span class="hint">Scroll to zoom, drag the background to pan</span>
</section>

<style>
  .zoom {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 12px;
    border-bottom: 1px solid var(--border);
  }
  .hint {
    font-size: 12px;
    line-height: 1.35;
    color: var(--text);
  }
  /* Sidebar-sized, and as wide at 50% as at 200%: the shared button defaults to a page form's size. */
  .zoom :global(.ui-btn) {
    flex: none;
    min-width: 4rem;
    padding: 0.2rem 0.7rem;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
</style>
