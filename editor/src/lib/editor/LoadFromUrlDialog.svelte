<script lang="ts">
import Button from '$lib/ui/Button.svelte'
import Dialog from '$lib/ui/Dialog.svelte'

// Asks for the URL to load an exported algorithm from. It stays open, saying why, until a load
// works; whoever loads closes it then.
type Props = {
  open: boolean
  url: string
  /** Why the last try failed; '' before the first. */
  problem: string
  /** A load is running: OK waits for it. */
  busy: boolean
  onload: () => void
}
let { open = $bindable(false), url = $bindable(''), problem, busy, onload }: Props = $props()

const uid = $props.id()
const formId = `${uid}-form`
const problemId = `${uid}-problem`

function submit(event: SubmitEvent) {
  event.preventDefault()
  onload()
}
</script>

<Dialog bind:open title="Load from URL" description="An exported algorithm, read by this page in the browser.">
  <form id={formId} novalidate onsubmit={submit}>
    <label for="{uid}-url">Schema URL</label>
    <input
      id="{uid}-url"
      type="url"
      bind:value={url}
      placeholder="https://"
      spellcheck="false"
      autocomplete="url"
      aria-invalid={problem !== ''}
      aria-describedby={problem === '' ? undefined : problemId}
    />
    {#if problem !== ''}
      <p class="problem" id={problemId} role="alert">{problem}</p>
    {/if}
  </form>
  {#snippet footer()}
    <Button type="button" variant="secondary" onclick={() => (open = false)}>Cancel</Button>
    <Button type="submit" form={formId} disabled={busy || url.trim() === ''}>OK</Button>
  {/snippet}
</Dialog>

<style>
  label {
    display: block;
    margin-bottom: 0.25rem;
    font-size: 14px;
  }
  input {
    box-sizing: border-box;
    width: 100%;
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
  .problem {
    margin: 0.5rem 0 0;
    font-size: 14px;
    color: #c0392b;
  }
</style>
