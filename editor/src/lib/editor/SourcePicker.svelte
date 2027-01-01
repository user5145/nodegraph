<script lang="ts">
import Button from '$lib/ui/Button.svelte'
import Select from '$lib/ui/Select.svelte'
import type { Scope } from './scopeOf'

// Where one input reads from. A block's value arrives by pipe, so a piped input shows where it comes
// from and a button to disconnect it; pipes are drawn by dragging, never picked here. Anything else
// is picked from the canvas's other values, including, inside a loop, the blocks around it, which no
// pipe reaches. New host inputs are made in the sidebar, not here.
type Props = {
  /** The id the input reads; '' when nothing is connected. */
  id: string
  /** Names the input for screen readers, such as "bonus: compared". */
  label: string
  scope: Scope
  onchange: (id: string) => void
}
let { id, label, scope, onchange }: Props = $props()

const NONE = 'none'
const ID = 'id:'

const piped = $derived(scope.blocks.includes(id))
const options = $derived([
  {
    value: NONE,
    label: 'not connected',
  },
  ...grouped('Loop values', scope.loopValues),
  ...grouped('Around the loop', scope.around),
  ...grouped('Loop variables', scope.variables),
  ...grouped('Not found here', unknown(id)),
  ...grouped('From the host', scope.runInputs),
])

function grouped(group: string, ids: string[]) {
  return ids.map((value) => ({
    value: `${ID}${value}`,
    label: value,
    group,
  }))
}

// An id nothing on this canvas offers (a typo, or a block of another canvas) stays visible.
function unknown(current: string): string[] {
  const offered = [
    ...scope.loopValues,
    ...scope.around,
    ...scope.variables,
    ...scope.runInputs,
  ]
  return current === '' || offered.includes(current)
    ? []
    : [
        current,
      ]
}

function pick(value: string) {
  onchange(value === NONE ? '' : value.slice(ID.length))
}
</script>

<span class="picker">
  {#if piped}
    <span class="pipe" title="Piped from {id}">← {id}</span>
    <Button type="button" variant="secondary" aria-label="Disconnect {label} from {id}" title="Disconnect" onclick={() => onchange('')}>✕</Button>
  {:else}
    <Select
      label="{label}: where it reads from"
      placeholder="not connected"
      {options}
      value={id === '' ? NONE : `${ID}${id}`}
      onValueChange={pick}
    />
  {/if}
</span>

<style>
  .picker {
    display: flex;
    gap: 4px;
    align-items: center;
    min-width: 0;
  }
  .pipe,
  .picker :global(.ui-select) {
    box-sizing: border-box;
    flex: 1;
    min-width: 0;
    height: 26px;
    min-height: 26px;
    padding: 0 6px;
    border-radius: 6px;
    font-family: var(--mono);
    font-size: 12px;
  }
  .pipe {
    overflow: hidden;
    line-height: 26px;
    background: var(--accent-bg);
    color: var(--text-h);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .picker :global(.ui-select) {
    gap: 4px;
  }
  .picker :global(.ui-select__value) {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .picker :global(.ui-btn) {
    flex: none;
    height: 26px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 1;
  }
</style>
