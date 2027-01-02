<script lang="ts">
import { Tooltip } from 'bits-ui'
import type { Snippet } from 'svelte'

// The app's tooltip: a thin wrapper over bits-ui's headless Tooltip, which opens on hover and on
// keyboard focus, closes on Escape and wires the aria. [trigger] is the content of the button it
// opens from, a button so a keyboard reaches it too; [children] is what it shows, portalled over
// everything, scrolling when long.
type Props = {
  /** Names the trigger for screen readers. */
  label: string
  trigger: Snippet
  children: Snippet
  /** Classes for the trigger. */
  class?: string
}
let { label, trigger, children, class: className }: Props = $props()
</script>

<Tooltip.Provider delayDuration={200}>
  <Tooltip.Root>
    <Tooltip.Trigger class={`ui-tooltip__trigger ${className ?? ''}`} aria-label={label}>
      {@render trigger()}
    </Tooltip.Trigger>
    <Tooltip.Portal>
      <Tooltip.Content class="ui-tooltip__content" sideOffset={6}>
        {@render children()}
      </Tooltip.Content>
    </Tooltip.Portal>
  </Tooltip.Root>
</Tooltip.Provider>

<style>
  /* Global, not scoped: bits-ui renders the real elements inside its components, the content
     portalled out of this component's DOM entirely. */
  :global(.ui-tooltip__trigger) {
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    padding: 0;
    cursor: default;
  }

  :global(.ui-tooltip__content) {
    z-index: 200;
    max-width: 22rem;
    max-height: 16rem;
    overflow-y: auto;
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--bg);
    color: var(--text-h);
    box-shadow: var(--shadow);
    font-size: 12px;
  }
</style>
