<script lang="ts">
import type { BlockResult } from '$lib/run/blockResult'
import Tooltip from '$lib/ui/Tooltip.svelte'

// What a block returned in the last run, for its card's bottom-right corner: its last value, or that
// it failed. Hovering it, or focusing it, lists every value in the order the block returned them,
// an error with its reason. Values from before the last change show grayed.
type Props = {
  results: readonly BlockResult[]
  stale: boolean
  /** The block's name, for screen readers. */
  name: string
}
let { results, stale, name }: Props = $props()

/** Short enough for a card's corner; the list shows each value whole. */
const SHORT = new Intl.NumberFormat(undefined, {
  maximumSignificantDigits: 6,
})
/** A loop may run a thousand times, nested loops far more: the list keeps to the last ones. */
const LISTED = 200

const last = $derived(results.at(-1))
const listed = $derived(results.slice(-LISTED))
const hidden = $derived(results.length - listed.length)

function shortOf(result: BlockResult): string {
  return result.kind === 'value' ? SHORT.format(result.value) : 'error'
}

function wholeOf(result: BlockResult): string {
  return result.kind === 'value' ? String(result.value) : `error: ${result.reason}`
}
</script>

{#if last}
  <Tooltip label="{name} returned {wholeOf(last)}" class="result">
    {#snippet trigger()}
      <span class="value" class:error={last.kind === 'error'} class:stale>{shortOf(last)}</span>
    {/snippet}
    {#if hidden > 0}
      <p class="hidden">{hidden} earlier values not listed</p>
    {/if}
    {#each listed as result, index (index)}
      <p class="entry" class:error={result.kind === 'error'}>
        <span class="number">{hidden + index + 1}.</span> {wholeOf(result)}
      </p>
    {/each}
  </Tooltip>
{/if}

<style>
  .value {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 6px;
    background: var(--accent-bg);
    color: var(--text-h);
    font-family: var(--mono);
    font-size: 12px;
  }
  .value.error {
    background: rgb(192 57 43 / 0.15);
    color: #c0392b;
  }
  .value.stale {
    filter: grayscale(1);
    opacity: 0.5;
  }
  .hidden {
    margin: 0 0 0.25rem;
    opacity: 0.7;
  }
  .entry {
    margin: 0.1rem 0;
    font-family: var(--mono);
    white-space: pre-wrap;
  }
  .entry.error {
    color: #c0392b;
  }
  .number {
    display: inline-block;
    min-width: 2.5rem;
    opacity: 0.6;
  }
</style>
