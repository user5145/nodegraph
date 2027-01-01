<script lang="ts">
import Button from '$lib/ui/Button.svelte'
import { algorithmNameProblem } from './algorithmNameProblem'

// Names a new, empty algorithm.
type Props = {
  oncreate: (name: string) => void
  oncancel: () => void
}
let { oncreate, oncancel }: Props = $props()

let name = $state('')
let problem = $state('')

function create(event: SubmitEvent) {
  event.preventDefault()
  const wanted = name.trim()
  problem = algorithmNameProblem(wanted)
  if (problem === '') oncreate(wanted)
}

const focusOnMount = (element: HTMLInputElement) => element.focus()
</script>

<form class="new" onsubmit={create} aria-label="New algorithm">
  <label for="new-algorithm-name">Name of the new algorithm</label>
  <div class="row">
    <input
      id="new-algorithm-name"
      bind:value={name}
      spellcheck="false"
      autocomplete="off"
      aria-invalid={problem !== ''}
      aria-describedby={problem === '' ? undefined : 'new-algorithm-problem'}
      onkeydown={(event) => event.key === 'Escape' && oncancel()}
      {@attach focusOnMount}
    />
    <Button type="submit">Create</Button>
    <Button type="button" variant="secondary" onclick={oncancel}>Cancel</Button>
  </div>
  {#if problem !== ''}
    <p class="problem" id="new-algorithm-problem" role="alert">{problem}</p>
  {/if}
</form>

<style>
  .new {
    margin-top: 0.75rem;
  }
  label {
    display: block;
    margin-bottom: 0.25rem;
    font-size: 14px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: center;
  }
  /* Takes what the buttons leave of the row, so they stay beside it in a popup. */
  input {
    flex: 1 1 12rem;
    min-width: 0;
    min-height: 44px;
    padding: 0 0.75rem;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--bg);
    color: var(--text-h);
    font-family: var(--mono);
    font-size: 16px;
  }
  input:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  input[aria-invalid='true'] {
    border-color: #c0392b;
  }
  .row :global(.ui-btn--secondary) {
    flex: none;
  }
  .problem {
    margin: 0.5rem 0 0;
    font-size: 14px;
    color: #c0392b;
  }
</style>
