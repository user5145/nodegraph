<script lang="ts">
import { drag } from 'd3-drag'
import { select } from 'd3-selection'
import type { Attachment } from 'svelte/attachments'
import type { AlgorithmBlock, AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import Button from '$lib/ui/Button.svelte'
import Select from '$lib/ui/Select.svelte'
import BlockCard from './BlockCard.svelte'
import { type CanvasPoint, canvasBox } from './canvasBox'
import { CARD } from './cardGeometry'
import { compareWithNumber } from './compareWithNumber'
import { connectEdge } from './connectEdge'
import { constantPortsOf } from './constantPortsOf'
import { dropUnreadConstants } from './dropUnreadConstants'
import { isLoop } from './isLoop'
import { loopNameProblem } from './loopNameProblem'
import LoopPartName from './LoopPartName.svelte'
import { type EdgePlace, edgeRowsOf } from './edgeRowsOf'
import { PIPE_DROP, pipeTarget } from './pipeTarget'
import type { ProblemPlace } from './problemPlaces'
import { renameProblem } from './renameProblem'
import type { RenameRequest } from './renameRequest'
import type { BlockResult } from '$lib/run/blockResult'
import { scopeOf } from './scopeOf'
import StopRuleRow from './StopRuleRow.svelte'
import { type Wire, wiresOf } from './wiresOf'

// One canvas: the top level, or the inside of a loop. Cards sit at their stored positions and pipes
// run from a block's dot to the rows that read it. Dragging from a dot draws a new pipe; dropped on
// a row of this canvas, the row's own card takes it. A loop's canvas has an inner edge on its right,
// where its stop rules, best output and outputs take pipes from the blocks inside. Its empty
// background is a pan surface for the viewport around it.
type Props = {
  nodes: AlgorithmBlock[]
  /** The loop this canvas is the inside of; none at the top level. */
  loop?: AlgorithmBlock
  /** Loop names from the top level down to this canvas. */
  path: string[]
  definition: AlgorithmDefinition
  problems: ProblemPlace[]
  /** The zoom the viewport draws the canvas at. */
  zoom: number
  /** The block key of the loop new blocks go into; null for the top level. */
  selectedLoop: string | null
  /** Block keys of the blocks reading the input picked in the inputs list. */
  highlighted: ReadonlySet<string>
  /** Host inputs the sidebar lists, read or not: the input dropdowns offer them too. */
  keptInputs: string[]
  /** Renames a block, or a loop's variable or output; the definition's owner rewires their readers. */
  onrename: (request: RenameRequest) => void
  /** What each block returned in the last run, by block key; none before any run. */
  results?: ReadonlyMap<string, readonly BlockResult[]>
  /** The last run was of the definition or mock values as they were before a change since. */
  resultsStale?: boolean
}
let {
  nodes = $bindable(),
  loop = $bindable(),
  path,
  definition,
  problems,
  zoom,
  selectedLoop,
  highlighted,
  keptInputs,
  onrename,
  results = new Map(),
  resultsStale = false,
}: Props = $props()

let canvas: HTMLDivElement
let pipe = $state<{
  from: string
  id: string
  start: CanvasPoint
  end: CanvasPoint
} | null>(null)
let dropTarget: HTMLElement | null = null

const canvasKey = $derived(path.join('/'))
const loopKind = $derived(loop !== undefined && isLoop(loop.type) ? loop.type : null)
const scope = $derived(scopeOf(definition, path, keptInputs))
const box = $derived(canvasBox(nodes, loop ?? null))
const wires = $derived(wiresOf(nodes, loopKind))
const edgeRows = $derived(loopKind === null ? [] : edgeRowsOf(loopKind))
// A stop rule may read the loop's own variables, besides a pipe from a block inside.
const ownVariables = $derived(
  loop !== undefined && loop.type.kind === 'RepeatLoop'
    ? Object.keys(loop.type.variables).map((variable) => `${loop?.name}.${variable}`)
    : [],
)
// Done here, where the blocks are owned: a constant is one of them.
const ports = $derived(constantPortsOf(nodes, loopKind, scope, definition.nodes))
const byName = $derived(
  new Map(
    nodes.map((node) => [
      node.name,
      node,
    ]),
  ),
)

function outPoint(from: string, output: number): CanvasPoint | null {
  const node = byName.get(from)
  if (node === undefined) return null
  // A loop's output rows stand in the card's right column, from right under the header.
  const y = output < 0 ? CARD.header / 2 : CARD.header + output * CARD.row + CARD.row / 2
  return {
    x: node.uiPosX + (box.cards[from]?.width ?? CARD.width),
    y: node.uiPosY + y,
  }
}

function inPoint(wire: Wire): CanvasPoint | null {
  if (wire.to === '')
    return box.edge === null
      ? null
      : {
          x: box.edge.x,
          y: box.edge.y + wire.row * CARD.row + CARD.row / 2,
        }
  const node = byName.get(wire.to)
  return node === undefined
    ? null
    : {
        x: node.uiPosX,
        y: node.uiPosY + CARD.header + wire.row * CARD.row + CARD.row / 2,
      }
}

function curve(a: CanvasPoint, b: CanvasPoint): string {
  const bend = Math.max(40, Math.abs(b.x - a.x) / 2)
  return `M${a.x},${a.y} C${a.x + bend},${a.y} ${b.x - bend},${b.y} ${b.x},${b.y}`
}

function wirePath(wire: Wire): string {
  const a = outPoint(wire.from, wire.output)
  const b = inPoint(wire)
  return a === null || b === null ? '' : curve(a, b)
}

// A dot of block [from] is the handle a pipe carrying [id] is dragged from, out of output [output]
// (-1 for the header dot). Dropped on a row of this canvas, the row's own card takes it.
function pipeDrag(from: string, id: string, output: number): Attachment<HTMLElement> {
  return (dot) => {
    const behavior = drag<HTMLElement, unknown>()
      // d3-drag docs: https://d3js.org/d3-drag "The event.x and event.y are relative to the
      // container": from this canvas's corner, in screen pixels, as it is drawn zoomed.
      .container(() => canvas)
      .on('start', () => {
        const start = outPoint(from, output)
        pipe =
          start === null
            ? null
            : {
                from,
                id,
                start,
                end: start,
              }
      })
      .on('drag', (event) => {
        if (pipe === null) return
        pipe.end = {
          x: event.x / zoom,
          y: event.y / zoom,
        }
        markDropTarget(portAt(event.x, event.y))
      })
      .on('end', (event) => dropPipe(portAt(event.x, event.y)))
    const handle = select(dot).call(behavior)
    return () => {
      handle.on('.drag', null)
    }
  }
}

function dropPipe(port: HTMLElement | null) {
  const id = pipe?.id
  markDropTarget(null)
  pipe = null
  if (port === null || id === undefined) return
  port.dispatchEvent(
    new CustomEvent(PIPE_DROP, {
      detail: id,
    }),
  )
  // The row taken may have held a constant: it goes with the row's old source.
  dropUnreadConstants(nodes, loopKind)
}

// A pipe lands only on a port of this canvas, and never on the block it leaves. [x] and [y] are
// from the canvas's corner in screen pixels, as d3-drag gives them.
function portAt(x: number, y: number): HTMLElement | null {
  if (pipe === null) return null
  const origin = canvas.getBoundingClientRect()
  const port = document
    .elementFromPoint(origin.left + canvas.clientLeft + x, origin.top + canvas.clientTop + y)
    ?.closest<HTMLElement>('[data-port]')
  return port !== null &&
    port !== undefined &&
    port.dataset.canvas === canvasKey &&
    port.dataset.block !== pipe.from
    ? port
    : null
}

function markDropTarget(port: HTMLElement | null) {
  if (port === dropTarget) return
  dropTarget?.removeAttribute('data-drop')
  port?.setAttribute('data-drop', '')
  dropTarget = port
}

function removeLabel(place: EdgePlace): string {
  return place.kind === 'output' ? 'Remove output' : 'Disconnect'
}

function connectHere(place: EdgePlace, id: string) {
  if (loopKind === null) return
  connectEdge(loopKind, place, id, scope, definition.nodes)
  dropUnreadConstants(nodes, loopKind)
}

// An output's name, on this canvas's edge: this canvas is the inside of the loop that has it.
function outputNameProblem(name: string, current: string): string {
  return loop === undefined ? '' : loopNameProblem(loop, 'output', name, current)
}

function renameOutput(from: string, to: string) {
  if (loop === undefined) return
  onrename({
    what: 'output',
    path: path.slice(0, -1),
    loop: loop.name,
    from,
    to,
  })
}

function remove(index: number) {
  nodes.splice(index, 1)
  dropUnreadConstants(nodes, loopKind)
}
</script>

<div
  class="canvas"
  class:inner={loop !== undefined}
  bind:this={canvas}
  data-pan-surface
  style:width="{box.width}px"
  style:height="{box.height}px"
  style:--dots="{CARD.dots}px"
>
  <svg class="wires" width={box.width} height={box.height} aria-hidden="true">
    {#each wires as wire (`${wire.from}#${wire.output}>${wire.to}#${wire.row}`)}
      <path d={wirePath(wire)} />
    {/each}
    {#if pipe}
      <path class="drawing" d={curve(pipe.start, pipe.end)} />
    {/if}
  </svg>

  {#if box.edge}
    <div class="edge" style:left="{box.edge.x}px" style:top="{box.edge.y}px" style:width="{box.edge.width}px">
      {#each edgeRows as edgeRow, index (index)}
        {#if edgeRow.kind === 'heading'}
          <p class="edge-heading" style:height="{CARD.row}px">{edgeRow.label}</p>
        {:else if edgeRow.kind === 'variablePicker'}
          <!-- No port: a variable is picked here, not piped. -->
          <div class="edge-row" style:height="{CARD.row}px">
            <!-- Made anew after each rule added, so it shows its placeholder again. -->
            <span class="newRule">
              {#key loopKind?.kind === 'RepeatLoop' ? loopKind.breakWhen.length : 0}
              <Select
                label="{loop?.name}: add a stop rule on a variable"
                placeholder="variable"
                options={ownVariables.map((variable) => ({ value: variable, label: variable.slice(variable.indexOf('.') + 1) }))}
                onValueChange={(variable) => connectHere({ kind: 'newStopRule' }, variable)}
              />
              {/key}
            </span>
          </div>
        {:else}
          <div
            class="edge-row"
            style:height="{CARD.row}px"
            data-port
            data-canvas={canvasKey}
            data-block=""
            {@attach pipeTarget((id) => connectHere(edgeRow.place, id))}
          >
            <span class="port" class:piped={edgeRow.id !== '' && scope.blocks.includes(edgeRow.id)} aria-hidden="true"></span>
            {#if edgeRow.place.kind === 'stopRule' && loopKind?.kind === 'RepeatLoop'}
              {@const rule = loopKind.breakWhen[edgeRow.place.index]}
              <StopRuleRow
                bind:rule={loopKind.breakWhen[edgeRow.place.index]}
                blocks={scope.blocks}
                variables={ownVariables}
                label="{loop?.name} {edgeRow.label}"
                compared={ports.named(rule.comparedTo)?.value ?? null}
                oncompare={(value) => compareWithNumber(nodes, rule, value, scope, definition.nodes)}
                onremove={() => connectHere(edgeRow.place, '')}
              />
            {:else if edgeRow.place.kind === 'newStopRule'}
              <span class="hint">
                {ownVariables.length > 0 ? 'drop a block, or pick a variable below:' : 'drop a block to add a stop rule'}
              </span>
            {:else if edgeRow.place.kind === 'newOutput'}
              <span class="hint">drop a block to add an output</span>
            {:else}
              {#if edgeRow.place.kind === 'output' && loop !== undefined}
                <LoopPartName
                  part="output"
                  name={edgeRow.label}
                  loop={loop.name}
                  nameProblem={(name) => outputNameProblem(name, edgeRow.label)}
                  onrename={(to) => renameOutput(edgeRow.label, to)}
                />
              {:else}
                <span class="edge-label" title={edgeRow.label}>{edgeRow.label}</span>
              {/if}
              {#if edgeRow.id === ''}
                <span class="hint">drop a block here</span>
              {:else}
                <span class="pipe" title="Piped from {edgeRow.id}">← {edgeRow.id}</span>
                <Button
                  type="button"
                  variant="secondary"
                  aria-label="{removeLabel(edgeRow.place)} {edgeRow.label} from {edgeRow.id}"
                  title={removeLabel(edgeRow.place)}
                  onclick={() => connectHere(edgeRow.place, '')}
                >
                  ✕
                </Button>
              {/if}
            {/if}
          </div>
        {/if}
      {/each}
    </div>
  {/if}

  <!-- Keyed by the block itself, not its name: a renamed card stays the same card, focus and all. -->
  {#each nodes as block, index (block)}
    {#if block.type.kind !== 'Constant'}
    <BlockCard
      bind:block={nodes[index]}
      {path}
      {definition}
      {scope}
      {problems}
      size={box.cards[block.name]}
      {zoom}
      {selectedLoop}
      {highlighted}
      {keptInputs}
      pipeHandle={(id, output) => pipeDrag(block.name, id, output)}
      nameProblem={(name) => renameProblem(name, block.name, nodes, scope, definition.nodes)}
      {ports}
      {onrename}
      ondelete={() => remove(index)}
      {results}
      {resultsStale}
    />
    {/if}
  {/each}
</div>

<style>
  .canvas {
    position: relative;
  }
  /* A loop's inside shows its dots within the card; the top level's fill the viewport around it. */
  .canvas.inner {
    background-image: radial-gradient(var(--border) 1px, transparent 1px);
    background-size: var(--dots) var(--dots);
  }
  .wires {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  path {
    fill: none;
    stroke: var(--accent-border);
    stroke-width: 2;
  }
  path.drawing {
    stroke: var(--accent);
    stroke-dasharray: 6 4;
  }
  /* The loop's inner edge: where values leave a run (stop rules, best output, outputs). */
  .edge {
    position: absolute;
    box-sizing: border-box;
    border-left: 2px dashed var(--accent-border);
    cursor: auto;
  }
  .edge-heading {
    box-sizing: border-box;
    display: flex;
    align-items: flex-end;
    margin: 0;
    padding: 0 10px 4px 12px;
    font-size: 11px;
    font-weight: 600;
    color: var(--text-h);
  }
  .edge-row {
    position: relative;
    box-sizing: border-box;
    display: flex;
    gap: 6px;
    align-items: center;
    padding: 0 6px 0 12px;
  }
  .edge-row:global([data-drop]) {
    background: var(--accent-bg);
  }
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
  .edge-row :global(.ui-btn.loop-part-name) {
    flex: none;
    max-width: 90px;
  }
  .edge-label {
    flex: none;
    max-width: 90px;
    overflow: hidden;
    font-size: 11px;
    color: var(--text);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .hint {
    overflow: hidden;
    font-size: 11px;
    font-style: italic;
    color: var(--text);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .pipe {
    flex: 1;
    min-width: 0;
    height: 24px;
    overflow: hidden;
    padding: 0 6px;
    border-radius: 6px;
    background: var(--accent-bg);
    color: var(--text-h);
    font-family: var(--mono);
    font-size: 12px;
    line-height: 24px;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .newRule {
    flex: 1;
    min-width: 0;
    max-width: 200px;
  }
  .newRule :global(.ui-select) {
    width: 100%;
    min-width: 0;
    height: 24px;
    min-height: 24px;
    padding: 0 4px;
    border-radius: 6px;
    font-size: 12px;
  }
  .edge-row :global(.ui-btn) {
    flex: none;
    height: 24px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 1;
  }
</style>
