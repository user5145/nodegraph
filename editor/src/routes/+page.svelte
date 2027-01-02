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
import LoadFromUrlDialog from '$lib/editor/LoadFromUrlDialog.svelte'
import NewAlgorithmForm from '$lib/editor/NewAlgorithmForm.svelte'
import RunPanel from '$lib/editor/RunPanel.svelte'
import ZoomControl from '$lib/editor/ZoomControl.svelte'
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
import { renameLoopVariable } from '$lib/editor/renameLoopVariable'
import type { RenameRequest } from '$lib/editor/renameRequest'
import { revealBlock } from '$lib/editor/revealBlock'
import { sampleDefinition } from '$lib/editor/sampleDefinition'
import { scopeOf } from '$lib/editor/scopeOf'
import { startNaming } from '$lib/editor/startNaming'
import { log } from '$lib/log'
import { readJson } from '$lib/readJson'
import type { LastRun } from '$lib/run/lastRun'
import { runAlgorithm } from '$lib/run/runAlgorithm'
import { runStatusOf } from '$lib/run/runStatusOf'
import type { RunVariable } from '$lib/run/runVariable'
import Button from '$lib/ui/Button.svelte'
import Dialog from '$lib/ui/Dialog.svelte'
import { writeJson } from '$lib/writeJson'

// The editor: it opens on a sample algorithm. Starting a new one, importing an exported file or
// loading one from a URL replaces whatever is open, changed or not; then its blocks are changed and
// the result exported. Nothing is ever sent anywhere.

const SCOPE = 'editor'
/** Far above any algorithm's export, which runs to tens of kilobytes; keeps a wrong pick from stalling the tab. */
const IMPORT_LIMIT = 5 * 1024 * 1024

const sample = sampleDefinition()
let definition = $state<AlgorithmDefinition>(sample)
/** The JSON the definition was opened as, so changes show against it; '' for a new algorithm. */
let loadedJson = $state(writeJson(sample, AlgorithmDefinition))
/** The URL typed or pasted to load a definition from. */
let schemaUrl = $state('')
/** The popup asking for that URL is open. */
let loadOpen = $state(false)
/** Why the last load from a URL failed, shown in its popup. */
let loadProblem = $state('')
let status = $state('Start from this sample, or use New algorithm, Import JSON or Load from URL.')
let busy = $state(false)
let exportOpen = $state(false)
let zoom = $state(1)
let canvasViewport = $state<ReturnType<typeof CanvasViewport>>()
/** The block key of the loop picked to take new blocks; null for the top level. */
let selectedLoop = $state<string | null>(null)
/**
 * Host inputs the sidebar lists: those the opened definition reads, and those added since. One
 * whose last reader goes stays listed until it is removed or the page reloads; an export holds
 * only the blocks.
 */
let keptInputs = $state<string[]>(scopeOf(sample, []).runInputs)
/**
 * The mock value of each host input that has one set, standing in for the host's while the
 * algorithm is tried here; any other is 0. Never part of the definition, so never exported.
 */
let mocks = $state<Record<string, number>>({})
/** The input whose readers are outlined. */
let highlightedInput = $state<string | null>(null)
/** The last run and what it returned; raw, as it is only ever replaced whole. */
let lastRun = $state.raw<LastRun | undefined>()
/** Runs asked for and not back yet: an auto run may start while another is going. */
let runsGoing = $state(0)
/** The popup naming a new algorithm is open. */
let creating = $state(false)
let importPicker: HTMLInputElement

const dirty = $derived(writeJson(definition, AlgorithmDefinition) !== loadedJson)
const loops = $derived(loopTargets(definition.nodes))
// A deleted loop stops being the target by itself; new blocks then go to the top level.
const target = $derived(loops.some((loop) => loop.key === selectedLoop) ? selectedLoop : null)
const readers = $derived(inputReaders(definition.nodes))
const inputs = $derived(scopeOf(definition, [], keptInputs))
const variables = $derived(loopVariablesOf(definition.nodes))
const box = $derived(canvasBox(definition.nodes, null))
const highlighted = $derived(
  new Set(highlightedInput === null ? [] : (readers.get(highlightedInput) ?? [])),
)
// A run takes the definition as it leaves the editor and every listed host input at its mock value.
const runVariables = $derived(
  inputs.runInputs.map(
    (id): RunVariable => ({
      id,
      value: mocks[id] ?? 0,
    }),
  ),
)
const runJson = $derived(writeJson(leavingEditor(definition), AlgorithmDefinition))
const runInput = $derived(
  JSON.stringify({
    runJson,
    runVariables,
  }),
)
const runUpToDate = $derived(lastRun?.input === runInput)

// Done here, where the definition is owned: a rename rewires blocks on every canvas up the path.
function rename(request: RenameRequest) {
  const { path, from, to } = request
  if (request.what === 'output') renameLoopOutput(definition.nodes, path, request.loop, from, to)
  else if (request.what === 'variable')
    renameLoopVariable(definition.nodes, path, request.loop, from, to)
  else {
    renameBlock(definition.nodes, path, from, to)
    if (selectedLoop !== null)
      selectedLoop = movedBlockKey(selectedLoop, blockKey(path, from), blockKey(path, to))
  }
  log.debug(SCOPE, `renamed ${request.what} ${blockKey(path, from)} to ${to}`)
}

// A loop's block key is its inner canvas's path, joined by '/', which no name contains.
async function add(kind: NewBlockKind) {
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

// Its mock value goes with it: added again, it starts at 0.
function removeInput(id: string) {
  keptInputs = keptInputs.filter((kept) => kept !== id)
  delete mocks[id]
}

async function run() {
  const input = runInput
  const started = performance.now()
  runsGoing++
  const report = await runAlgorithm(runJson, runVariables)
  runsGoing--
  lastRun = {
    report,
    took: performance.now() - started,
    input,
  }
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
  const refusal = 'That file is not an exported algorithm.'
  if (file.size > IMPORT_LIMIT) return refuse(refusal)
  const read = readJson(await file.text(), AlgorithmDefinition)
  if (!read.ok) return refuse(refusal)
  openRead(read.value, 'imported')
}

function openLoadDialog() {
  loadProblem = ''
  loadOpen = true
}

// The popup stays open until a load works, saying why the last try didn't.
async function loadTypedUrl() {
  const typed = definitionUrlOf(schemaUrl, location.href)
  if (!typed.ok) return refuseUrl('Enter an http or https URL.')
  busy = true
  try {
    const answer = await HTTP.get(typed.url, AlgorithmDefinition)
    if (!answer.ok) return refuseUrl('That URL did not send an exported algorithm.')
    openRead(answer.value, 'loaded')
    loadOpen = false
  } catch (e) {
    loadProblem =
      'Could not load from that URL: check it, and that its server lets this page read it (CORS).'
    log.error(SCOPE, 'loading from a URL failed', e)
  } finally {
    busy = false
  }
}

function openRead(opened: AlgorithmDefinition, how: 'imported' | 'loaded') {
  open(opened, writeJson(opened, AlgorithmDefinition))
  status = `${how === 'imported' ? 'Imported' : 'Loaded'} ${opened.name}.`
  log.info(SCOPE, `${how} ${opened.name}`)
}

function refuse(message: string) {
  status = message
  log.warn(SCOPE, `refused a definition: ${message}`)
}

function refuseUrl(message: string) {
  loadProblem = message
  log.warn(SCOPE, `refused a definition from a URL: ${message}`)
}

// The editor starts afresh on [next], dropping what was open, mock values back at 0; [loaded] is the
// JSON it was opened as, so changes show against it.
function open(next: AlgorithmDefinition, loaded: string) {
  selectedLoop = null
  keptInputs = scopeOf(next, []).runInputs
  mocks = {}
  highlightedInput = null
  lastRun = undefined
  definition = next
  loadedJson = loaded
}

// The definition as it leaves the editor, to be exported or run. A constant no row reads is left
// out: only rows hold constants.
function leavingEditor(current: AlgorithmDefinition): AlgorithmDefinition {
  const leaving = $state.snapshot(current)
  dropUnreadConstants(leaving.nodes, null)
  return leaving
}

function exportJson(current: AlgorithmDefinition): string {
  const exported = leavingEditor(current)
  exported.generatedAt = Temporal.Now.instant().toString({
    smallestUnit: 'second',
  })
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
  <header class="topbar">
    <h1>nodegraph</h1>
    <Button type="button" variant="secondary" disabled={busy} onclick={() => (creating = true)}>
      New algorithm
    </Button>
    <Button type="button" variant="secondary" disabled={busy} onclick={() => importPicker.click()}>
      Import JSON
    </Button>
    <input bind:this={importPicker} type="file" accept="application/json,.json" hidden onchange={importFile} />
    <Button type="button" variant="secondary" disabled={busy} onclick={openLoadDialog}>
      Load from URL
    </Button>
    <p class="status" role="status" aria-live="polite" title={status}>{status}</p>
  </header>

  <Dialog bind:open={creating} title="New algorithm">
    <NewAlgorithmForm oncreate={createNew} oncancel={() => (creating = false)} />
  </Dialog>
  <LoadFromUrlDialog bind:open={loadOpen} bind:url={schemaUrl} problem={loadProblem} {busy} onload={loadTypedUrl} />

  <div class="workspace">
    <div class="canvasArea">
      <CanvasViewport
        bind:this={canvasViewport}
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
          results={lastRun?.report.results}
          resultsStale={lastRun !== undefined && !runUpToDate}
        />
      </CanvasViewport>
    </div>
    <EditorSidebar>
      <ZoomControl {zoom} onreset={() => canvasViewport?.resetZoom()} />
      <section class="export" aria-label="Export">
        <Button type="button" variant="secondary" onclick={() => (exportOpen = true)}>Export JSON</Button>
        <span class="state">{dirty ? 'Changed since opening' : 'No changes since opening'}</span>
      </section>
      <div class="runArea">
        <RunPanel
          running={runsGoing > 0}
          upToDate={runUpToDate}
          stale={lastRun !== undefined && !runUpToDate}
          status={runStatusOf(lastRun, runsGoing > 0)}
          input={runInput}
          onrun={run}
        />
      </div>
      <InputList
        host={inputEntriesOf(inputs.runInputs, readers)}
        variables={inputEntriesOf(variables, readers)}
        highlighted={highlightedInput}
        onhighlight={highlight}
        nameProblem={(name) => inputNameProblem(name, definition.nodes, inputs)}
        onadd={addInput}
        onremove={removeInput}
        {mocks}
        onmock={(id, value) => (mocks[id] = value)}
      />
      <BlockMenu {loops} {target} ontarget={(key) => (selectedLoop = key)} onadd={add} />
    </EditorSidebar>
  </div>

  {#if exportOpen}
    <DefinitionExportDialog
      bind:open={exportOpen}
      title="Export {definition.name}"
      note="The definition, stamped with when it was exported."
      filename="{definition.name}.json"
      json={exportJson(definition)}
    />
  {/if}
</main>

<style>
  /* The bar takes one thin line; the canvas and the sidebar take the rest of the window. */
  .editor {
    display: flex;
    flex-direction: column;
    height: 100vh;
  }
  .topbar {
    box-sizing: border-box;
    display: flex;
    flex: none;
    gap: 6px;
    align-items: center;
    height: 40px;
    padding: 0 12px;
    border-bottom: 1px solid var(--border);
  }
  h1 {
    margin: 0 10px 0 0;
    font-size: 16px;
    line-height: 1;
  }
  /* Bar-sized: the shared button defaults to a page form's size. */
  .topbar :global(.ui-btn),
  .export :global(.ui-btn) {
    flex: none;
    padding: 0.2rem 0.7rem;
    font-size: 13px;
  }
  /* The last message, on what is left of the line; hovering it shows all of it. */
  .status {
    flex: 1;
    min-width: 0;
    margin: 0 0 0 8px;
    overflow: hidden;
    font-size: 13px;
    color: var(--text);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .export {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 12px;
    border-bottom: 1px solid var(--border);
  }
  .runArea {
    padding: 12px;
    border-bottom: 1px solid var(--border);
  }
  .state {
    font-size: 12px;
    color: var(--text);
  }
  /* The canvas takes what the sidebar leaves of the window's width. */
  .workspace {
    display: flex;
    flex: 1;
    align-items: stretch;
    min-height: 0;
  }
  .canvasArea {
    flex: 1;
    min-width: 0;
  }
</style>
