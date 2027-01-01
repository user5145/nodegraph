<script lang="ts">
import Button from '$lib/ui/Button.svelte'
import type { InputEntry } from './inputEntriesOf'
import NumberField from './NumberField.svelte'

// The sidebar's inputs: what blocks read that isn't made on their canvas. The host's inputs come
// with the run call; loop variables are carried by their repeat loops. Pressing one outlines the
// blocks that read it. Only host inputs are added here, and one no block reads offers an ✕ in place
// of its count: it stays listed until removed or the page reloads, and an export keeps only what blocks read.
// Each host input has a mock value standing in for the host's, kept by the editor and never exported.
type Props = {
  host: InputEntry[]
  /** Variables of every repeat loop, as `<loop>.<name>`: shown, set by their loops. */
  variables: InputEntry[]
  /** The input whose readers are outlined; null for none. */
  highlighted: string | null
  onhighlight: (id: string | null) => void
  /** Why [name] can't be added as a new host input; '' when it can. */
  nameProblem: (name: string) => string
  onadd: (id: string) => void
  onremove: (id: string) => void
  /** The mock value of each host input that has one set; any other is 0. */
  mocks: Readonly<Record<string, number>>
  onmock: (id: string, value: number) => void
}
let {
  host,
  variables,
  highlighted,
  onhighlight,
  nameProblem,
  onadd,
  onremove,
  mocks,
  onmock,
}: Props = $props()

const uid = $props.id()

let name = $state('')
let problem = $state('')

const groups = $derived([
  {
    name: 'From the host',
    entries: host,
    fromHost: true,
  },
  {
    name: 'Loop variables',
    entries: variables,
    fromHost: false,
  },
])

function readersOf(entry: InputEntry): string {
  if (entry.readers === 0) return 'not read'
  return entry.readers === 1 ? '1 block' : `${entry.readers} blocks`
}

function add(event: SubmitEvent) {
  event.preventDefault()
  const wanted = name.trim()
  problem = nameProblem(wanted)
  if (problem !== '') return
  onadd(wanted)
  name = ''
}
</script>

<section class="inputs" aria-labelledby="{uid}-heading">
  <div class="head">
    <h2 id="{uid}-heading">Inputs</h2>
    <p class="caption">
      Host inputs come with the run; their mock values stand in for them here and are never exported. Loop
      variables are carried by their loops. Press one to outline the blocks that read it.
    </p>
  </div>

  <div class="groups">
    {#each groups as group, index (group.name)}
      <section aria-labelledby="{uid}-group-{index}">
        <h3 id="{uid}-group-{index}">{group.name}</h3>
        {#each group.entries as entry (entry.id)}
          <div class="entry">
            <Button
              type="button"
              variant="secondary"
              class="input"
              aria-pressed={highlighted === entry.id}
              disabled={entry.readers === 0}
              title={entry.readers === 0 ? undefined : `Outline the blocks that read ${entry.id}`}
              onclick={() => onhighlight(highlighted === entry.id ? null : entry.id)}
            >
              <span class="id">{entry.id}</span>
              {#if !(group.fromHost && entry.readers === 0)}
                <span class="readers">{readersOf(entry)}</span>
              {/if}
            </Button>
            {#if group.fromHost}
              <span class="mock" title="Mock value: stands in for the host's here, never exported">
                <NumberField
                  value={mocks[entry.id] ?? 0}
                  label="Mock value of {entry.id}"
                  onchange={(value) => value !== null && onmock(entry.id, value)}
                />
              </span>
            {/if}
            {#if group.fromHost && entry.readers === 0}
              <Button
                type="button"
                variant="secondary"
                class="remove"
                aria-label="Remove {entry.id}: no block reads it"
                title="No block reads it: remove"
                onclick={() => onremove(entry.id)}
              >
                ✕
              </Button>
            {/if}
          </div>
        {:else}
          <p class="none">None.</p>
        {/each}
      </section>
    {/each}
  </div>

  <form class="add" onsubmit={add} aria-label="Add a host input">
    <div class="addRow">
      <input bind:value={name} aria-label="Name of the new host input" placeholder="New host input" spellcheck="false" />
      <Button type="submit" variant="secondary">Add</Button>
    </div>
    {#if problem !== ''}
      <p class="problem" role="alert">{problem}</p>
    {/if}
    <p class="caption">An input no block reads stays listed until the page reloads; Export keeps only what blocks read.</p>
  </form>
</section>

<style>
  .head {
    padding: 12px 12px 0;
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
    margin: 4px 0 0;
    font-size: 11px;
    line-height: 1.35;
    color: var(--text);
  }
  .groups {
    padding: 0 6px;
  }
  .entry {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  /* The shared Button renders bits-ui's own element, so these are styled globally. */
  .entry :global(.ui-btn.input) {
    display: flex;
    flex: 1;
    gap: 8px;
    align-items: baseline;
    justify-content: space-between;
    min-width: 0;
    padding: 3px 8px;
    border: 0;
    border-left: 3px solid transparent;
    line-height: 1.4;
    border-radius: 6px;
    text-align: left;
  }
  .entry :global(.ui-btn.input:not(:disabled):hover),
  .entry :global(.ui-btn.input:focus-visible) {
    background: var(--accent-bg);
  }
  /* The same amber as the outline on the blocks that read it. */
  .entry :global(.ui-btn.input[aria-pressed='true']) {
    border-left-color: #e0a800;
    background: var(--accent-bg);
  }
  .entry :global(.ui-btn.input:disabled) {
    opacity: 0.7;
    cursor: default;
  }
  /* Where the count would be, the size of the count. */
  .entry :global(.ui-btn.remove) {
    flex: none;
    height: 20px;
    margin-right: 4px;
    padding: 0 6px;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--text);
    font-size: 12px;
    line-height: 20px;
  }
  .entry :global(.ui-btn.remove:hover),
  .entry :global(.ui-btn.remove:focus-visible) {
    background: var(--accent-bg);
    color: #c0392b;
  }
  .id {
    overflow: hidden;
    font-family: var(--mono);
    font-size: 12px;
    color: var(--text-h);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .readers {
    flex: none;
    font-size: 11px;
    color: var(--text);
  }
  .mock {
    flex: none;
    width: 64px;
  }
  .mock :global(.number) {
    height: 24px;
    padding: 0 4px;
    font-size: 12px;
  }
  .none {
    margin: 2px 8px 6px;
    font-size: 12px;
    color: var(--text);
  }
  .add {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 12px 12px;
  }
  .addRow {
    display: flex;
    gap: 6px;
  }
  /* Sidebar-sized: the shared button defaults to a page form's size. */
  .addRow :global(.ui-btn) {
    flex: none;
    padding: 0 0.9rem;
    font-size: 13px;
  }
  input {
    flex: 1;
    min-width: 0;
    height: 30px;
    padding: 0 10px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--code-bg);
    color: var(--text-h);
    font-family: var(--mono);
    font-size: 13px;
  }
  .problem {
    margin: 0;
    font-size: 12px;
    color: #c0392b;
  }
</style>
