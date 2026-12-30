<script lang="ts">
import Button from '$lib/ui/Button.svelte'
import type { LoopPart } from './loopNameProblem'
import NamePopover from './NamePopover.svelte'

// The name of a loop's input (on its row of the card), or of its variable or output (on the inner
// edge). Clicking it opens a popup to rename it, and an input's to set its unit too. Each is added and
// removed where it is wired: an input through the spare row, a variable or output on the inner edge.
type Props = {
  part: LoopPart
  name: string
  /** Names the loop for screen readers, such as "savings". */
  loop: string
  /** Why it can't take [name]; '' when it can. */
  nameProblem: (name: string) => string
  onrename: (name: string) => void
  /** With [onunit], the popup sets the unit too: only an input has one. */
  unit?: string
  onunit?: (unit: string) => void
}
let { part, name, loop, nameProblem, onrename, unit = '', onunit }: Props = $props()

const PART_LABELS: Record<LoopPart, string> = {
  input: 'Input',
  variable: 'Variable',
  output: 'Output',
}
const action = $derived(onunit === undefined ? 'rename' : 'rename or set its unit')
</script>

<NamePopover label="{PART_LABELS[part]} {name} of {loop}" {name} {nameProblem} {onrename} {unit} {onunit}>
  {#snippet trigger(props)}
    <Button
      {...props}
      type="button"
      variant="secondary"
      class="loop-part-name"
      aria-label="{loop} {part} {name}{unit === '' ? '' : ` in ${unit}`}: {action}"
      title="Click to {action === 'rename' ? 'rename it' : 'rename it or set its unit'}"
    >
      <span class="input-name">{name}</span>
      {#if unit !== ''}
        <span class="input-unit">{unit}</span>
      {/if}
    </Button>
  {/snippet}
</NamePopover>

<style>
  /* Looks like the row's label until hovered: the trigger is bits-ui's <button>, out of this scope. */
  :global(.ui-btn.loop-part-name) {
    display: flex;
    gap: 4px;
    align-items: baseline;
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
  :global(.ui-btn.loop-part-name .input-name) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :global(.ui-btn.loop-part-name .input-unit) {
    flex: none;
    opacity: 0.7;
  }
</style>
