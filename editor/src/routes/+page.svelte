<script lang="ts">
import { tick } from 'svelte'
import { HTTP } from '$lib/api/endpoints'
import AlgorithmCanvas from '$lib/editor/AlgorithmCanvas.svelte'
import { AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import { addBlock } from '$lib/editor/addBlock'
import BlockMenu from '$lib/editor/BlockMenu.svelte'
import CanvasViewport from '$lib/editor/CanvasViewport.svelte'
import { blockKey } from '$lib/editor/blockKey'
import { canvasBox } from '$lib/editor/canvasBox'
import { definitionUrlOf } from '$lib/editor/definitionUrlOf'
import { dropUnreadConstants } from '$lib/editor/dropUnreadConstants'
import DefinitionExportDialog from '$lib/editor/DefinitionExportDialog.svelte'
import EditorSidebar from '$lib/editor/EditorSidebar.svelte'
import InputList from '$lib/editor/InputList.svelte'
import NewAlgorithmForm from '$lib/editor/NewAlgorithmForm.svelte'
import { inputEntriesOf } from '$lib/editor/inputEntriesOf'
import { inputNameProblem } from '$lib/editor/inputNameProblem'
import { inputReaders } from '$lib/editor/inputReaders'
import { loopKeyAt } from '$lib/editor/loopKeyAt'
import { loopTargets } from '$lib/editor/loopTargets'
import { loopVariablesOf } from '$lib/editor/loopVariablesOf'
import { movedBlockKey } from '$lib/editor/movedBlockKey'
import type { NewBlockKind } from '$lib/editor/newBlock'
import { renameBlock } from '$lib/editor/renameBlock'
import { renameLoopOutput } from '$lib/editor/renameLoopOutput'
import { renameLoopInput } from '$lib/editor/renameLoopInput'
import { renameLoopVariable } from '$lib/editor/renameLoopVariable'
import type { RenameRequest } from '$lib/editor/renameRequest'
import { revealBlock } from '$lib/editor/revealBlock'
import { scopeOf } from '$lib/editor/scopeOf'
import { startNaming } from '$lib/editor/startNaming'
import { log } from '$lib/log'
import { type JsonRead, readJson } from '$lib/readJson'
import Button from '$lib/ui/Button.svelte'
import { writeJson } from '$lib/writeJson'

// The editor: start a new algorithm, import an exported file, or load one from a URL, then change
// its blocks and export the result. Nothing is ever sent anywhere.

const SCOPE = 'editor'
/** Far above any algorithm's export, which runs to tens of kilobytes; keeps a wrong pick from stalling the tab. */
const IMPORT_LIMIT = 5 * 1024 * 1024

let definition = $state<AlgorithmDefinition | null>(null)
/** The JSON the definition was opened as, so changes show against it; '' for a new algorithm. */
let loadedJson = $state('')
/** The URL typed or pasted to load a definition from. */
let schemaUrl = $state('')
let status = $state('')
let busy = $state(false)
let exportOpen = $state(false)
let zoom = $state(1)
/** The block key of the loop picked to take new blocks; null for the top level. */
let selectedLoop = $state<string | null>(null)
/**
 * Host inputs the sidebar lists: those the opened definition reads, and those added since. One
 * whose last reader goes stays listed until it is removed or the page reloads; an export holds
 * only the blocks.
 */
let keptInputs = $state<string[]>([])
/** The input whose readers are outlined. */
let highlightedInput = $state<string | null>(null)
/** The form naming a new algorithm is open. */
let creating = $state(false)
let importPicker: HTMLInputElement

const dirty = $derived(
  definition !== null && writeJson(definition, AlgorithmDefinition) !== loadedJson,
)
const loops = $derived(definition === null ? [] : loopTargets(definition.nodes))
// A deleted loop stops being the target by itself; new blocks then go to the top level.
const target = $derived(loops.some((loop) => loop.key === selectedLoop) ? selectedLoop : null)
const readers = $derived(
  definition === null ? new Map<string, string[]>() : inputReaders(definition.nodes),
)
const inputs = $derived(definition === null ? null : scopeOf(definition, [], keptInputs))
const variables = $derived(definition === null ? [] : loopVariablesOf(definition.nodes))
const highlighted = $derived(
  new Set(highlightedInput === null ? [] : (readers.get(highlightedInput) ?? [])),
)

// Done here, where the definition is owned: a rename rewires blocks on every canvas up the path.
function rename(request: RenameRequest) {
  if (definition === null) return
  const { path, from, to } = request
  if (request.what === 'output') renameLoopOutput(definition.nodes, path, request.loop, from, to)
  else if (request.what === 'variable')
    renameLoopVariable(definition.nodes, path, request.loop, from, to)
  else if (request.what === 'input') renameLoopInput(definition.nodes, path, request.loop, from, to)
  else {
    renameBlock(definition.nodes, path, from, to)
    if (selectedLoop !== null)
      selectedLoop = movedBlockKey(selectedLoop, blockKey(path, from), blockKey(path, to))
  }
  log.debug(SCOPE, `renamed ${request.what} ${blockKey(path, from)} to ${to}`)
}

// A loop's block key is its inner canvas's path, joined by '/', which no name contains.
async function add(kind: NewBlockKind) {
  if (definition === null) return
  const key = addBlock(definition, target === null ? [] : target.split('/'), kind, keptInputs)
  if (key === '') return
  log.info(SCOPE, `added ${kind} block ${key}`)
  await tick()
  startNaming(key)
}

// The first reader is brought into view: the others may be anywhere on the canvas.
async function highlight(id: string | null) {
  highlightedInput = id
  const first = id === null ? undefined : readers.get(id)?.[0]
  if (first === undefined) return
  await tick()
  revealBlock(first)
}

function addInput(id: string) {
  keptInputs = [
    ...keptInputs,
    id,
  ]
  log.info(SCOPE, `added input ${id}`)
}

// A new algorithm exists only here until it is exported, so leaving the page warns about it.
function createNew(name: string) {
  creating = false
  open(
    {
      name,
      version: '1',
      nodes: [],
    },
    '',
  )
  status = `New algorithm ${name}: add blocks from the sidebar, then export it as JSON.`
  log.info(SCOPE, `started a new algorithm ${name}`)
}

// Read in the browser: only the definition's shape is checked, not the algorithm.
async function importFile(event: Event) {
  const picker = event.currentTarget as HTMLInputElement
  const file = picker.files?.[0]
  picker.value = ''
  if (file === undefined) return
  if (file.size > IMPORT_LIMIT) return refuse('That file is not an exported algorithm.')
  openRead(
    readJson(await file.text(), AlgorithmDefinition),
    'imported',
    'That file is not an exported algorithm.',
  )
}

function submitUrl(event: SubmitEvent) {
  event.preventDefault()
  const read = definitionUrlOf(schemaUrl, location.href)
  if (!read.ok) {
    status = 'Enter an http or https URL.'
    log.warn(SCOPE, 'refused a URL that is not http or https')
    return
  }
  run(() => loadFrom(read.url))
}

async function loadFrom(url: URL) {
  openRead(
    await HTTP.get(url, AlgorithmDefinition),
    'loaded',
    'That URL did not send an exported algorithm.',
  )
}

function openRead(
  read: JsonRead<AlgorithmDefinition>,
  how: 'imported' | 'loaded',
  refusal: string,
) {
  if (!read.ok) return refuse(refusal)
  const opened = read.value
  open(opened, writeJson(opened, AlgorithmDefinition))
  status = `${how === 'imported' ? 'Imported' : 'Loaded'} ${opened.name} version ${opened.version}.`
  log.info(SCOPE, `${how} ${opened.name} version ${opened.version}`)
}

function refuse(message: string) {
  status = message
  log.warn(SCOPE, `refused a definition: ${message}`)
}

// The editor starts afresh on [next]; [loaded] is the JSON it was opened as, so changes show against it.
function open(next: AlgorithmDefinition, loaded: string) {
  selectedLoop = null
  keptInputs = scopeOf(next, []).runInputs
  highlightedInput = null
  definition = next
  loadedJson = loaded
}

// Back to the definition as it was opened; a new algorithm has nothing to go back to, so it closes.
function discard() {
  if (loadedJson === '') {
    definition = null
    status = ''
    return
  }
  const read = readJson(loadedJson, AlgorithmDefinition)
  if (read.ok) open(read.value, loadedJson)
  status = ''
}

async function run(action: () => Promise<void>) {
  busy = true
  try {
    await action()
  } catch (e) {
    status =
      'Could not load from that URL: check it, and that its server lets this page read it (CORS).'
    log.error(SCOPE, 'loading from a URL failed', e)
  } finally {
    busy = false
  }
}

// The definition as it leaves the editor. A constant no row reads is left out: only rows hold
// constants.
function exportJson(current: AlgorithmDefinition): string {
  const exported = $state.snapshot(current)
  dropUnreadConstants(exported.nodes, null)
  return writeJson(exported, AlgorithmDefinition)
}
</script>

<svelte:head>
  <title>nodegraph</title>
</svelte:head>

<svelte:window
  onbeforeunload={(event) => {
    if (dirty) event.preventDefault()
  }}
/>

<main class="editor">
  <div class="column">
    <header>
      <h1>nodegraph</h1>
      <div class="pick">
        <Button type="button" variant="secondary" disabled={busy || dirty || creating} onclick={() => (creating = true)}>
          New algorithm
        </Button>
        <Button type="button" variant="secondary" disabled={busy || dirty} onclick={() => importPicker.click()}>
          Import JSON
        </Button>
        <input bind:this={importPicker} type="file" accept="application/json,.json" hidden onchange={importFile} />
        <form class="load" novalidate onsubmit={submitUrl}>
          <div>
            <label for="schema-url">Schema URL</label>
            <input
              id="schema-url"
              type="url"
              bind:value={schemaUrl}
              placeholder="https://"
              spellcheck="false"
              autocomplete="url"
            />
          </div>
          <Button type="submit" variant="secondary" disabled={busy || dirty || schemaUrl.trim() === ''}>Load</Button>
        </form>
        {#if dirty}
          <Button type="button" variant="secondary" disabled={busy} onclick={discard}>Discard changes</Button>
        {/if}
      </div>
      {#if creating}
        <NewAlgorithmForm oncreate={createNew} oncancel={() => (creating = false)} />
      {/if}
      <p class="status" role="status" aria-live="polite">{status}</p>
    </header>

    {#if definition}
      <section class="bar" aria-label="Export">
        <div>
          <label for="version">Version</label>
          <input id="version" bind:value={definition.version} spellcheck="false" />
        </div>
        <Button type="button" variant="secondary" onclick={() => (exportOpen = true)}>Export JSON</Button>
        <span class="state">{dirty ? 'Changed since opening' : 'No changes since opening'}</span>
      </section>
    {:else}
      <p>
        Start with New algorithm, import an exported JSON file, or load one from a URL.
      </p>
    {/if}
  </div>

  {#if definition}
    {@const box = canvasBox(definition.nodes, null)}
    <div class="workspace">
      <div class="canvasArea">
        <CanvasViewport
          width={box.width}
          height={box.height}
          bind:zoom
          onplainclick={(pressed) => (selectedLoop = loopKeyAt(pressed))}
        >
          <AlgorithmCanvas
            bind:nodes={definition.nodes}
            path={[]}
            {definition}
            problems={[]}
            {zoom}
            selectedLoop={target}
            {highlighted}
            {keptInputs}
            onrename={rename}
          />
        </CanvasViewport>
      </div>
      <EditorSidebar>
        {#if inputs}
          <InputList
            host={inputEntriesOf(inputs.runInputs, readers)}
            variables={inputEntriesOf(variables, readers)}
            highlighted={highlightedInput}
            onhighlight={highlight}
            nameProblem={(name) => (definition === null ? '' : inputNameProblem(name, definition.nodes, inputs))}
            onadd={addInput}
            onremove={(id) => (keptInputs = keptInputs.filter((kept) => kept !== id))}
          />
        {/if}
        <BlockMenu {loops} {target} ontarget={(key) => (selectedLoop = key)} onadd={add} />
      </EditorSidebar>
    </div>

    {#if exportOpen}
      <DefinitionExportDialog
        bind:open={exportOpen}
        title="Export {definition.name}"
        note="The definition at version {definition.version}."
        filename="{definition.name}-{definition.version}.json"
        json={exportJson(definition)}
      />
    {/if}
  {/if}
</main>

<style>
  /* The canvas runs the full width of the window; everything else keeps to a readable column. */
  .editor {
    padding: 1.75rem 0 3rem;
  }
  .column {
    box-sizing: border-box;
    max-width: 1440px;
    margin: 0 auto;
    padding-inline: max(3vw, 16px);
  }
  header {
    padding-bottom: 1rem;
    border-bottom: 1px solid var(--border);
  }
  h1 {
    margin: 0 0 1rem;
  }
  .pick,
  .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: end;
  }
  .bar {
    padding-block: 1rem;
  }
  .load {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: end;
  }
  .load input {
    width: min(480px, 80vw);
  }
  label {
    display: block;
    margin-bottom: 0.25rem;
    font-size: 14px;
  }
  input {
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
  .status {
    min-height: 1.5em;
    margin: 0.75rem 0 0;
    font-size: 15px;
  }
  .state {
    padding-bottom: 0.75rem;
    font-size: 14px;
    color: var(--text);
  }
  /* The canvas takes what the block menu leaves of the window's width. */
  .workspace {
    display: flex;
    align-items: stretch;
  }
  .canvasArea {
    flex: 1;
    min-width: 0;
  }
  .bar :global(.ui-btn--secondary),
  .pick :global(.ui-btn--secondary) {
    flex: none;
  }
</style>
