<script lang="ts">
import { tick, untrack } from 'svelte'
import type { Attachment } from 'svelte/attachments'
import type {
  AlgorithmBlock,
  AlgorithmDefinition,
  VariableValue,
} from '$lib/editor/algorithmDefinition'
import Button from '$lib/ui/Button.svelte'
import Select from '$lib/ui/Select.svelte'
import AlgorithmCanvas from './AlgorithmCanvas.svelte'
import { blockKey } from './blockKey'
import BlockResultBadge from './BlockResultBadge.svelte'
import BlockSettings from './BlockSettings.svelte'
import { blockSummary } from './blockSummary'
import type { Box } from './canvasBox'
import { CARD } from './cardGeometry'
import ConstantPort from './ConstantPort.svelte'
import { connectInput } from './connectInput'
import type { ConstantPorts } from './constantPorts'
import { dragHandle } from './dragHandle'
import { type InputRow, inputRowsOf } from './inputRowsOf'
import { isLoop } from './isLoop'
import { KIND_LABELS } from './kindLabels'
import { loopNameProblem } from './loopNameProblem'
import LoopPartName from './LoopPartName.svelte'
import NumberField from './NumberField.svelte'
import { numberedName } from './numberedName'
import { outputRowsOf } from './outputRowsOf'
import { pipeTarget } from './pipeTarget'
import type { RenameRequest } from './renameRequest'
import type { ProblemPlace } from './problemPlaces'
import type { Scope } from './scopeOf'
import SourcePicker from './SourcePicker.svelte'
import type { BlockResult } from '$lib/run/blockResult'

// One block on a canvas: its input rows (ports pipes land on), its output dot (or a loop's output
// rows), the problems that name it, and on its bottom line the Settings and Delete buttons, and in
// the corner what it returned in the last run; an error it returned outlines it red. A
// loop's card holds its inner canvas beside its input rows, its output rows in the top-right corner;
// a repeat loop's variables, each with the number it starts from, stand where the input rows do. A
// variable change ends with a row picking another variable to set.
// The header is the drag handle; a click on the name, or Enter, edits it in place.
type Props = {
  block: AlgorithmBlock
  /** Loop names from the top level down to this block's canvas. */
  path: string[]
  definition: AlgorithmDefinition
  /** What this block's inputs can read on its canvas. */
  scope: Scope
  problems: ProblemPlace[]
  size: Box
  /** The zoom the canvas is drawn at: a drag moves the card by the pointer's distance over it. */
  zoom: number
  /** The block key of the loop new blocks go into, outlined; null for the top level. */
  selectedLoop: string | null
  /** Block keys of the blocks reading the input picked in the inputs list, outlined. */
  highlighted: ReadonlySet<string>
  /** Host inputs the sidebar lists, read or not. */
  keptInputs: string[]
  /**
   * Makes a dot of this card the handle a pipe is dragged from: [id] is what the input it lands on
   * will read (the block's name, or a loop's `loop.output`), [output] the output row it leaves (-1
   * for the header dot).
   */
  pipeHandle: (id: string, output: number) => Attachment<HTMLElement>
  /** Why this block can't take [name]; '' when it can. */
  nameProblem: (name: string) => string
  /** The constants of this card's canvas, which its input rows hold. */
  ports: ConstantPorts
  /** Renames a block, or a loop's variable or output; whoever owns the definition rewires their readers. */
  onrename: (request: RenameRequest) => void
  ondelete: () => void
  /** What each block returned in the last run, by block key; none before any run. */
  results?: ReadonlyMap<string, readonly BlockResult[]>
  /** The last run was of the definition or mock values as they were before a change since. */
  resultsStale?: boolean
}
let {
  block = $bindable(),
  path,
  definition,
  scope,
  problems,
  size,
  zoom,
  selectedLoop,
  highlighted,
  keptInputs,
  pipeHandle,
  nameProblem,
  ports,
  onrename,
  ondelete,
  results = new Map(),
  resultsStale = false,
}: Props = $props()

const uid = $props.id()
const nameId = `${uid}-name`
const nameProblemId = `${uid}-name-problem`

// Where the card stood, and how big it was drawn, when the press of a drag landed.
let dragStart = {
  x: 0,
  y: 0,
  width: 0,
  height: 0,
}
let renaming = $state(false)
let card = $state<HTMLElement>()
// The constant this card just added, whose popup opens at once to name it.
let justAdded = $state('')
let draft = $state('')

const key = $derived(blockKey(path, block.name))
const returned = $derived(results.get(key) ?? [])
// An error ends a run, so it is the last thing the block returned.
const failed = $derived(returned.at(-1)?.kind === 'error')
const canvasKey = $derived(path.join('/'))
const rows = $derived(inputRowsOf(block))
const outputs = $derived(outputRowsOf(block))
const loopKind = $derived(isLoop(block.type) ? block.type : undefined)
const repeat = $derived(block.type.kind === 'RepeatLoop' ? block.type : undefined)
const change = $derived(block.type.kind === 'ChangeVariable' ? block.type : undefined)
// A variable change sets a variable of a repeat loop around it, or one the host passes in.
const settable = $derived(
  change === undefined
    ? []
    : [
        ...scope.variables.map((variable) => ({
          value: variable,
          label: variable,
          group: 'Loop variables',
        })),
        ...scope.runInputs.map((input) => ({
          value: input,
          label: input,
          group: 'From the host',
        })),
      ].filter((option) => !Object.hasOwn(change.variables, option.value)),
)
const innerPath = $derived([
  ...path,
  block.name,
])
const mine = $derived(problemsNamed(block.name))
const summary = $derived(blockSummary(block, ports.named))
const draftProblem = $derived(renaming ? nameProblem(draft.trim()) : '')

// Problems of the block [name] on this card's canvas: this card's own, or a constant's of a row.
function problemsNamed(name: string): ProblemPlace[] {
  return problems.filter(
    (problem) => problem.block === name && problem.path.join(' › ') === path.join(' › '),
  )
}

// A new variable starts at 0, under a name none of the loop's others has.
function addVariable() {
  if (block.type.kind !== 'RepeatLoop') return
  const name = numberedName('variable', new Set(Object.keys(block.type.variables)))
  block.type.variables[name] = {
    kind: 'NumberValue',
    value: 0,
  }
}

function removeVariable(name: string) {
  if (block.type.kind === 'RepeatLoop') delete block.type.variables[name]
}

// Set from nothing yet: its row, added with it, takes the pipe or the pick.
function setVariable(variable: string) {
  if (block.type.kind === 'ChangeVariable') block.type.variables[variable] = ''
}

const snapped = (value: number) => Math.max(0, Math.round(value / CARD.grid) * CARD.grid)

// The header moves the card; a press on the name that barely moves stays a click, which renames.
const moveCard = dragHandle({
  begin: () => {
    dragStart = {
      ...dragStart,
      x: block.uiPosX,
      y: block.uiPosY,
    }
  },
  move: (dx, dy) => {
    block.uiPosX = snapped(dragStart.x + dx / zoom)
    block.uiPosY = snapped(dragStart.y + dy / zoom)
  },
})

// From the size the card is drawn at, so a drag starts where the corner is; dragged smaller than what
// the card holds, the minimum goes below it and the card stays as big as its content.
const resizeCard = dragHandle({
  begin: () => {
    dragStart = {
      ...dragStart,
      width: size.width,
      height: size.height,
    }
  },
  move: (dx, dy) => {
    block.minWidth = snapped(dragStart.width + dx / zoom)
    block.minHeight = snapped(dragStart.height + dy / zoom)
  },
})

function startRename() {
  if (renaming) return
  draft = block.name
  renaming = true
}

// Filled and selected once, by hand rather than bound, so the first key typed replaces the whole
// name. Untracked: re-run on every keystroke, it would select the text again each time.
function editorReady(editor: HTMLElement) {
  editor.textContent = untrack(() => draft)
  editor.focus()
  const range = document.createRange()
  range.selectNodeContents(editor)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

function editName(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    if (draftProblem === '') finishRename(true)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    stopRename(true)
  }
}

// Leaving the editor keeps a name that can be taken and drops one that can't.
function leaveName() {
  if (!renaming) return
  if (draftProblem === '') finishRename(false)
  else stopRename(false)
}

function finishRename(refocus: boolean) {
  const name = draft.trim()
  const from = block.name
  stopRename(refocus)
  if (name !== from)
    onrename({
      what: 'block',
      path,
      from,
      to: name,
    })
}

async function stopRename(refocus: boolean) {
  renaming = false
  if (!refocus) return
  await tick()
  document.getElementById(nameId)?.focus()
}
</script>

<article
  bind:this={card}
  class="card"
  class:loop={loopKind !== undefined}
  class:flagged={mine.length > 0}
  class:failed
  class:stale={resultsStale}
  class:selected={loopKind !== undefined && selectedLoop === key}
  class:reading={highlighted.has(key)}
  data-block-key={key}
  aria-current={loopKind !== undefined && selectedLoop === key ? 'true' : undefined}
  data-loop-key={loopKind === undefined ? undefined : key}
  style:left="{block.uiPosX}px"
  style:top="{block.uiPosY}px"
  style:width="{size.width}px"
  style:min-height="{size.height}px"
  aria-label="{KIND_LABELS[block.type.kind]} {block.name}"
>
  <!-- Mouse and touch only: cards are not moved by keyboard. -->
  <div class="header" role="presentation" style:height="{CARD.header}px" {@attach moveCard}>
    <span class="title">
      {#if renaming}
        <!-- plaintext-only, and read back as text only: a paste brings no markup with it. -->
        <span
          class="name editing"
          contenteditable="plaintext-only"
          role="textbox"
          tabindex="0"
          aria-label="New name for {block.name}"
          aria-invalid={draftProblem !== ''}
          aria-describedby={draftProblem === '' ? undefined : nameProblemId}
          spellcheck="false"
          oninput={(event) => (draft = event.currentTarget.textContent ?? '')}
          onkeydown={editName}
          onblur={leaveName}
          {@attach editorReady}
        ></span>
      {:else}
        <Button
          type="button"
          variant="secondary"
          class="name"
          id={nameId}
          data-rename={key}
          aria-label="{block.name}: rename"
          title="Click to rename, drag to move"
          onclick={startRename}
        >{block.name}</Button>
      {/if}
      <span class="kind">{KIND_LABELS[block.type.kind]}</span>
    </span>
    <span class="summary">{summary}</span>
    {#if draftProblem !== ''}
      <p class="name-problem" id={nameProblemId} role="alert">{draftProblem}</p>
    {/if}
  </div>
  {#if loopKind === undefined}
    <!-- Mouse and touch only, by design: connecting by keyboard is not offered. -->
    <span
      class="outdot"
      style:top="{CARD.header / 2 - 8}px"
      title="Drag onto another block's input to connect a pipe"
      aria-hidden="true"
      {@attach pipeHandle(block.name, -1)}
    ></span>
  {/if}

  {#if loopKind}
    <!-- Columns, so blocks inside can sit beside the input rows: those rows on the left, the inner
         canvas from right under the header, the output dots on the right. -->
    <div class="loop-body">
      <div class="loop-inputs" style:width="{CARD.loopInputs}px">
        {#each rows as row, index (index)}
          {@render inputRow(row)}
        {/each}
        {#if repeat}
          {@render variableRows(repeat.variables)}
        {/if}
      </div>
      <div class="inner" style:padding="{CARD.loopPadding}px">
        <AlgorithmCanvas
          bind:nodes={loopKind.nodes}
          bind:loop={block}
          path={innerPath}
          {definition}
          {problems}
          {zoom}
          {selectedLoop}
          {highlighted}
          {keptInputs}
          {onrename}
          {results}
          {resultsStale}
        />
      </div>
      {#if outputs.length > 0}
        <!-- In the top-right corner, over the inner canvas: its edge starts below them. -->
        <div class="loop-outputs" style:max-width="{CARD.searchEdge}px">
          {#each outputs as output, index (output)}
            <div class="row output" style:height="{CARD.row}px">
              <span class="label" title={output}>{output.slice(block.name.length + 1)}</span>
              <span
                class="outdot"
                title="Drag onto an input to connect {output}"
                aria-hidden="true"
                {@attach pipeHandle(output, index)}
              ></span>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {:else}
    {#each rows as row, index (index)}
      {@render inputRow(row)}
    {/each}
    {#if change}
      <div class="row" style:height="{CARD.row}px">
        <span class="label">set</span>
        <span class="source set-variable">
          <!-- Made anew after each variable added, so it shows its placeholder again. -->
          {#key Object.keys(change.variables).length}
            <Select
              label="{block.name}: set another variable"
              placeholder={settable.length > 0 ? 'variable' : 'no variable to set'}
              options={settable}
              onValueChange={setVariable}
            />
          {/key}
        </span>
      </div>
    {/if}
  {/if}

  {#each mine as problem, index (index)}
    <p class="problem">{problem.message}</p>
  {/each}

  <!-- The bottom line, right above where the settings popup opens: under the card, never over it. -->
  <div class="footer" style:height="{CARD.footer}px">
    <BlockSettings bind:block {card} />
    <Button type="button" variant="secondary" onclick={ondelete}>Delete</Button>
    <span class="returned">
      <BlockResultBadge results={returned} stale={resultsStale} name={block.name} />
    </span>
  </div>

  <!-- Mouse and touch only. -->
  <span class="resize" title="Drag to resize" aria-hidden="true" {@attach resizeCard}></span>
</article>

{#snippet variableRows(variables: Record<string, VariableValue>)}
  <p class="row heading" style:height="{CARD.row}px">Variables, at the first run</p>
  {#each Object.entries(variables) as [name, start] (name)}
    <div class="row" style:height="{CARD.row}px">
      <LoopPartName
        part="variable"
        {name}
        loop={block.name}
        nameProblem={(to) => loopNameProblem(block, 'variable', to, name)}
        onrename={(to) => onrename({ what: 'variable', path, loop: block.name, from: name, to })}
      />
      <span class="source">
        <NumberField
          value={start.value}
          label="{block.name} {name}: at the first run"
          onchange={(value) => value !== null && (start.value = value)}
        />
        <Button
          type="button"
          variant="secondary"
          class="remove-variable"
          aria-label="Remove variable {name} of {block.name}"
          title="Remove variable"
          onclick={() => removeVariable(name)}
        >
          ✕
        </Button>
      </span>
    </div>
  {/each}
  <div class="row" style:height="{CARD.row}px">
    <span></span>
    <span class="source">
      <Button type="button" variant="secondary" class="add-variable" onclick={addVariable}>Add a variable</Button>
    </span>
  </div>
{/snippet}

{#snippet inputRow(row: InputRow)}
  {@const constant = ports.named(row.id)}
  <div
    class="row"
    class:spare={row.place.kind === 'spare'}
    style:height="{CARD.row}px"
    data-port
    data-canvas={canvasKey}
    data-block={block.name}
    {@attach pipeTarget((id) => connectInput(block, row.place, id))}
  >
    <span class="port" class:piped={scope.blocks.includes(row.id)} aria-hidden="true"></span>
    <span class="label" title={row.label}>{row.label}</span>
    <span class="source">
      {#if constant}
        <ConstantPort
          {constant}
          label="{block.name}: {row.label}"
          startOpen={justAdded === constant.name}
          problems={problemsNamed(constant.name).map((problem) => problem.message)}
          nameProblem={(name) => ports.nameProblem(name, constant.name)}
          onrename={(to) => onrename({ what: 'block', path, from: constant.name, to })}
          onchange={(value, unitLabel) => ports.set(constant.name, value, unitLabel)}
          onremove={() => ports.remove(block, row.place)}
        />
      {:else}
        <SourcePicker id={row.id} label="{block.name}: {row.label}" {scope} onchange={(id) => connectInput(block, row.place, id)} />
        <Button
          type="button"
          variant="secondary"
          class="add-constant"
          aria-label="{block.name}: {row.label}: add a constant"
          title="Add a constant"
          onclick={() => (justAdded = ports.add(block, row.place))}
        >
          #
        </Button>
      {/if}
    </span>
  </div>
{/snippet}

<style>
  .card {
    position: absolute;
    box-sizing: border-box;
    border-radius: 10px;
    background: var(--bg);
    /* A shadow, not a border: a border would shift the rows the pipes are drawn to. */
    box-shadow: 0 0 0 1px var(--border), var(--shadow);
    /* Not the canvas's grab hand: the card isn't background to pan. */
    cursor: auto;
    /* A card resized taller than what it holds keeps its footer at the bottom. */
    display: flex;
    flex-direction: column;
  }
  .card.loop {
    background: var(--code-bg);
  }
  .card.flagged {
    box-shadow: 0 0 0 2px #c0392b, var(--shadow);
  }
  /* The block an error stopped the last run at; grayed, like its value, once the run is stale. */
  .card.failed {
    box-shadow: 0 0 0 3px #c0392b, var(--shadow);
  }
  .card.failed.stale {
    box-shadow: 0 0 0 3px #9ca3af, var(--shadow);
  }
  /* The loop new blocks go into: an outline outside the card, so a problem's red still shows. */
  .card.selected {
    outline: 3px solid var(--accent);
    outline-offset: 4px;
  }
  /* Reads the input picked in the inputs list: the same amber as that entry. */
  .card.reading {
    box-shadow: 0 0 0 3px #e0a800, var(--shadow);
  }
  .header {
    position: relative;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 0 10px;
    border-radius: 10px 10px 0 0;
    background: var(--accent-bg);
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .title {
    display: flex;
    gap: 6px;
    align-items: baseline;
    min-width: 0;
    font-size: 13px;
    /* Fixed, so the name's editor and the summary line both fit the header's fixed height. */
    line-height: 18px;
    color: var(--text-h);
    white-space: nowrap;
  }
  /* The name reads as the title it is; the button is bits-ui's own element, so it's styled globally. */
  .title :global(.ui-btn.name),
  .name {
    overflow: hidden;
    flex: 0 1 auto;
    min-width: 0;
    padding: 0 2px;
    margin-left: -2px;
    border: 0;
    border-radius: 4px;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: text;
  }
  .title :global(.ui-btn.name:hover) {
    text-decoration: underline dotted;
  }
  .title :global(.ui-btn.name:focus-visible) {
    outline: 2px solid var(--accent);
  }
  .name.editing {
    flex: 1;
    outline: 1px solid var(--accent);
    background: var(--bg);
    text-overflow: clip;
    user-select: text;
    -webkit-user-select: text;
  }
  .name.editing[aria-invalid='true'] {
    outline-color: #c0392b;
  }
  /* Over the rows rather than in flow: the rows keep their places, and the pipes with them. */
  .name-problem {
    position: absolute;
    top: calc(100% + 2px);
    right: 6px;
    left: 6px;
    z-index: 3;
    margin: 0;
    padding: 4px 8px;
    border-radius: 6px;
    background: var(--bg);
    box-shadow: 0 0 0 1px #c0392b, var(--shadow);
    color: #c0392b;
    font-size: 12px;
    white-space: normal;
  }
  .kind {
    flex: none;
  }
  .kind,
  .summary {
    font-size: 11px;
    color: var(--text);
  }
  .summary {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .row {
    position: relative;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: 64px 1fr;
    gap: 6px;
    align-items: center;
    padding: 0 10px 0 12px;
  }
  /* The row's source: the dropdown and the button adding a constant, or the constant it holds. */
  .source {
    display: flex;
    gap: 4px;
    align-items: center;
    min-width: 0;
  }
  .source > :global(*:first-child) {
    flex: 1;
    min-width: 0;
  }
  .source > :global(.ui-btn.add-constant),
  .source > :global(.ui-btn.remove-variable) {
    flex: none;
    width: 28px;
    height: 28px;
    padding: 0;
    font-family: var(--mono);
  }
  .row:global([data-drop]) {
    background: var(--accent-bg);
  }
  /* The spare row: a free port to connect a new input to, not an input yet. */
  /* One line across the column, not a label-and-source grid. */
  .row.heading {
    display: block;
    margin: 0;
    overflow: hidden;
    font-size: 11px;
    line-height: 32px;
    color: var(--text-h);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .source > :global(.ui-btn.add-variable) {
    flex: none;
    padding: 0.2rem 0.7rem;
    font-size: 12px;
  }
  /* Card-sized, like a row's source picker: the shared Select is a page form's size otherwise. */
  .set-variable :global(.ui-select) {
    box-sizing: border-box;
    gap: 4px;
    min-width: 0;
    height: 26px;
    min-height: 26px;
    padding: 0 6px;
    border-radius: 6px;
    font-family: var(--mono);
    font-size: 12px;
  }
  .set-variable :global(.ui-select__value) {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .row.spare .port {
    border-style: dashed;
  }
  .row.spare .label {
    font-style: italic;
    opacity: 0.75;
  }
  .loop-body {
    position: relative;
    display: flex;
    align-items: flex-start;
  }
  .loop-inputs {
    flex: none;
  }
  .loop-outputs {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 1;
  }
  .loop-inputs > .row {
    grid-template-columns: 132px 1fr;
  }
  .row.output {
    display: flex;
    justify-content: flex-end;
    padding-right: 16px;
  }
  .label {
    overflow: hidden;
    font-size: 11px;
    color: var(--text);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* Where a pipe lands: hollow until a block's pipe connects it. */
  .port {
    position: absolute;
    top: calc(50% - 5px);
    left: -6px;
    box-sizing: border-box;
    width: 10px;
    height: 10px;
    border: 2px solid var(--text);
    border-radius: 50%;
    background: var(--bg);
  }
  .port.piped {
    border-color: var(--accent);
    background: var(--accent);
  }
  /* Where a pipe leaves: drag it onto an input. */
  .outdot {
    position: absolute;
    right: -8px;
    z-index: 1;
    box-sizing: border-box;
    width: 16px;
    height: 16px;
    border: 3px solid var(--bg);
    border-radius: 50%;
    background: var(--accent);
    cursor: crosshair;
    touch-action: none;
  }
  .row.output .outdot {
    top: calc(50% - 8px);
  }
  .inner {
    flex: none;
    box-sizing: border-box;
  }
  .footer {
    box-sizing: border-box;
    flex: none;
    display: flex;
    margin-top: auto;
    gap: 6px;
    align-items: center;
    padding: 0 10px;
  }
  /* Bottom right, clear of the resize handle in the corner. */
  .returned {
    margin-left: auto;
    margin-right: 6px;
  }
  .footer :global(.ui-btn) {
    flex: none;
    padding: 0.25rem 0.7rem;
    font-size: 13px;
  }
  .problem {
    margin: 0;
    padding: 4px 10px;
    font-size: 12px;
    color: #c0392b;
  }
  /* The bottom-right corner: drag it to resize the card. */
  .resize {
    position: absolute;
    right: 0;
    bottom: 0;
    z-index: 1;
    width: 14px;
    height: 14px;
    border-bottom-right-radius: 10px;
    background: linear-gradient(
      135deg,
      transparent 45%,
      var(--text) 45% 52%,
      transparent 52% 66%,
      var(--text) 66% 73%,
      transparent 73%
    );
    opacity: 0.5;
    cursor: nwse-resize;
    touch-action: none;
  }
  .resize:hover {
    opacity: 1;
  }
</style>
