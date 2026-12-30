<script lang="ts">
import { log } from '$lib/log'
import Button from '$lib/ui/Button.svelte'
import Dialog from '$lib/ui/Dialog.svelte'

// Shows an algorithm definition as JSON to copy or download: the file a host ships as its seed,
// or a record of a version.
type Props = {
  open: boolean
  title: string
  note: string
  filename: string
  json: string
}
let { open = $bindable(false), title, note, filename, json }: Props = $props()

let copied = $state('')

async function copyJson() {
  try {
    await navigator.clipboard.writeText(json)
    copied = 'Copied.'
  } catch (e) {
    copied = 'Copy was blocked. Select the text and copy it.'
    log.warn('editor', 'clipboard write refused', e)
  }
}

// A plain browser download. Some webviews ignore it; Copy works everywhere.
function downloadJson() {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob(
      [
        json,
      ],
      {
        type: 'application/json',
      },
    ),
  )
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
</script>

<Dialog bind:open {title} description={note}>
  <pre>{json}</pre>
  {#snippet footer()}
    {#if copied}<span class="copied" role="status">{copied}</span>{/if}
    <Button type="button" variant="secondary" onclick={copyJson}>Copy</Button>
    <Button type="button" variant="secondary" onclick={downloadJson}>Download</Button>
    <Button type="button" onclick={() => (open = false)}>Close</Button>
  {/snippet}
</Dialog>

<style>
  pre {
    max-height: 50vh;
    margin: 0.75rem 0 0;
    padding: 0.9rem;
    overflow: auto;
    border-radius: 10px;
    background: var(--code-bg);
    color: var(--text-h);
    font: 13px / 1.5 var(--mono);
  }
  .copied {
    margin-right: auto;
    font-size: 14px;
  }
</style>
