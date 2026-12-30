import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { isLoop } from './isLoop'
import { loopRangeOf } from './loopRangeOf'
import { RANGE_PARTS } from './rangePart'

type IdRef = AlgorithmBlock['name']
type Rename = (id: string) => string

/**
 * Passes every id read on one canvas through [rename]: what its blocks read (the library's
 * Canvas.readsOf, plus inputs that must be empty), and what [loop], the loop around the canvas,
 * reads from inside: its variables' updates, its stop rules, its score and its outputs.
 */
export function rewireCanvas(nodes: AlgorithmBlock[], loop: AlgorithmBlock | null, rename: Rename) {
  for (const node of nodes) rewireReads(node, rename)
  if (loop !== null) rewireEdge(loop, rename)
}

function rewired(ref: IdRef, rename: Rename): IdRef {
  const id = rename(ref.id)
  return id === ref.id
    ? ref
    : {
        id,
      }
}

function rewireReads(node: AlgorithmBlock, rename: Rename) {
  node.input.forEach((input, index) => {
    node.input[index] = rewired(input, rename)
  })
  const kind = node.type
  if (kind.kind === 'Axes')
    for (const axis of kind.axes) if (axis.inputId) axis.inputId = rewired(axis.inputId, rename)
  if (!isLoop(kind)) return
  for (const input of kind.inputs) if (input.source) input.source = rewired(input.source, rename)
  const range = loopRangeOf(kind)
  if (range !== undefined)
    for (const part of RANGE_PARTS) range[part] = rewired(range[part], rename)
  if (kind.kind === 'RepeatLoop')
    for (const variable of kind.variables) variable.start = rewired(variable.start, rename)
  if (kind.kind !== 'SearchLoop' || kind.candidates.kind !== 'Listed') return
  for (const candidate of kind.candidates.candidates)
    candidate.inputs.forEach((input, index) => {
      if (input) candidate.inputs[index] = rewired(input, rename)
    })
}

function rewireEdge(loop: AlgorithmBlock, rename: Rename) {
  const kind = loop.type
  if (!isLoop(kind)) return
  if (kind.kind === 'RepeatLoop') {
    for (const variable of kind.variables) variable.update = rewired(variable.update, rename)
    for (const rule of kind.breakWhen) rule.inputId = rewired(rule.inputId, rename)
  } else kind.score = rewired(kind.score, rename)
  for (const output of kind.outputs) output.from = rewired(output.from, rename)
}
