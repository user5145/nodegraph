<script lang="ts">
import Button from '$lib/ui/Button.svelte'
import Select from '$lib/ui/Select.svelte'
import BlockIcon from './BlockIcon.svelte'
import { BLOCK_MENU } from './blockMenu'
import type { LoopTarget } from './loopTargets'
import type { NewBlockKind } from './newBlock'

// The sidebar's block menu: block kinds in groups, each with an icon and a line on what it
// does. Pressing one adds that block to the top level, or into the selected loop. The "New blocks
// go into" choice follows a click on a loop's card, and keyboard users pick the loop there too.
type Props = {
  /** Every loop new blocks can go into. */
  loops: LoopTarget[]
  /** The block key of the loop new blocks go into; null for the top level. */
  target: string | null
  ontarget: (key: string | null) => void
  onadd: (kind: NewBlockKind) => void
}
let { loops, target, ontarget, onadd }: Props = $props()

const TOP = 'top'
const LOOP = 'loop:'
const uid = $props.id()

let filter = $state('')

const wanted = $derived(filter.trim().toLowerCase())
const groups = $derived(
  BLOCK_MENU.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        item.label.toLowerCase().includes(wanted) ||
        item.description.toLowerCase().includes(wanted),
    ),
  })).filter((group) => group.items.length > 0),
)
const targetOptions = $derived([
  {
    value: TOP,
    label: 'Top level',
  },
  ...loops.map((loop) => ({
    value: `${LOOP}${loop.key}`,
    label: loop.label,
  })),
])

function pickTarget(value: string) {
  ontarget(value.startsWith(LOOP) ? value.slice(LOOP.length) : null)
}
</script>

<section class="menu" aria-labelledby="{uid}-heading">
  <div class="head">
    <h2 id="{uid}-heading">Blocks</h2>
    <span class="caption" aria-hidden="true">New blocks go into</span>
    <Select
      label="New blocks go into"
      class="target"
      options={targetOptions}
      value={target === null ? TOP : `${LOOP}${target}`}
      onValueChange={pickTarget}
    />
    <div class="filter">
      <input bind:value={filter} aria-label="Filter blocks" placeholder="Filter" spellcheck="false" />
      {#if filter !== ''}
        <Button type="button" variant="secondary" aria-label="Clear the filter" onclick={() => (filter = '')}>✕</Button>
      {/if}
    </div>
  </div>

  <div class="groups">
    {#each groups as group, index (group.name)}
      <section aria-labelledby="{uid}-group-{index}">
        <h3 id="{uid}-group-{index}">{group.name}</h3>
        {#each group.items as item (item.kind)}
          <Button
            type="button"
            variant="secondary"
            class="item"
            aria-label="Add {item.label}"
            aria-describedby="{uid}-{item.kind}"
            onclick={() => onadd(item.kind)}
          >
            <BlockIcon kind={item.kind} />
            <span class="text">
              <span class="label">{item.label}</span>
              <span class="description" id="{uid}-{item.kind}">{item.description}</span>
            </span>
          </Button>
        {/each}
      </section>
    {:else}
      <p class="none">No block matches "{filter.trim()}".</p>
    {/each}
  </div>
</section>

<style>
  .menu {
    border-top: 1px solid var(--border);
  }
  .head {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 12px 8px;
  }
  h2 {
    margin: 0;
    font-size: 15px;
    color: var(--text-h);
  }
  h3 {
    margin: 0;
    padding: 8px 6px 4px;
    font-size: 14px;
    color: var(--text-h);
  }
  .caption {
    margin-bottom: -4px;
    font-size: 11px;
    color: var(--text);
  }
  .filter {
    display: flex;
    gap: 6px;
  }
  input {
    flex: 1;
    min-width: 0;
    height: 30px;
    padding: 0 10px;
    border: 1px solid var(--border);
    border-radius: 15px;
    background: var(--code-bg);
    color: var(--text-h);
    font-size: 13px;
  }
  .groups {
    padding: 0 6px 8px;
  }
  /* The menu's buttons are the shared Button; bits-ui renders them, so they're styled globally. */
  .groups :global(.ui-btn.item) {
    display: flex;
    gap: 10px;
    align-items: center;
    width: 100%;
    padding: 6px;
    border: 0;
    border-radius: 8px;
    text-align: left;
  }
  .groups :global(.ui-btn.item:hover),
  .groups :global(.ui-btn.item:focus-visible) {
    background: var(--accent-bg);
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .label {
    font-size: 13px;
    line-height: 1.3;
    color: var(--text-h);
  }
  .description {
    font-size: 11px;
    line-height: 1.35;
    color: var(--text);
  }
  .none {
    margin: 8px 6px;
    font-size: 12px;
    color: var(--text);
  }
</style>
