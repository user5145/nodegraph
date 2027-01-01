<script lang="ts">
import Button from '$lib/ui/Button.svelte'
import type { LoopPart } from './loopNameProblem'
import NamePopover from './NamePopover.svelte'

// The name of a repeat loop's variable (on its card) or of a loop's output (on its inner edge).
// Clicking it opens a popup to rename it. A variable is added and removed on the card, an output
// where it is wired, on the inner edge.
type Props = {
  part: LoopPart
  name: string
  /** Names the loop for screen readers, such as "savings". */
  loop: string
  /** Why it can't take [name]; '' when it can. */
  nameProblem: (name: string) => string
  onrename: (name: string) => void
}
let { part, name, loop, nameProblem, onrename }: Props = $props()

const PART_LABELS: Record<LoopPart, string> = {
  variable: 'Variable',
  output: 'Output',
}
</script>

<NamePopover label="{PART_LABELS[part]} {name} of {loop}" {name} {nameProblem} {onrename}>
  {#snippet trigger(props)}
    <Button
      {...props}
      type="button"
      variant="secondary"
      class="loop-part-name"
      aria-label="{loop} {part} {name}: rename"
      title="Click to rename it"
    >
      <span class="part-name">{name}</span>
    </Button>
  {/snippet}
</NamePopover>

<style>
  /* Looks like the row's label until hovered: the trigger is bits-ui's <button>, out of this scope. */
  :global(.ui-btn.loop-part-name) {
    display: flex;
    min-width: 0;
    padding: 0 2px;
    margin-left: -2px;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--text);
    font-size: 11px;
    text-align: left;
  }
  :global(.ui-btn.loop-part-name:hover) {
    text-decoration: underline dotted;
  }
  :global(.ui-btn.loop-part-name .part-name) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
