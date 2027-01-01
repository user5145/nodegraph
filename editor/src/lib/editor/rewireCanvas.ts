import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { isLoop } from './isLoop'
import { loopRangeOf } from './loopRangeOf'
import { RANGE_PARTS } from './rangePart'

type Rename = (id: string) => string

/**
 * Passes every id read on one canvas through [rename]: what its blocks read (the library's
 * upstream_of, plus inputs that must be empty) and the variables its changes set, and what [loop],
 * the loop around the canvas, reads from inside: its stop rules, its best output and its outputs.
 */
export function rewireCanvas(nodes: AlgorithmBlock[], loop: AlgorithmBlock | null, rename: Rename) {
  for (const node of nodes) rewireReads(node, rename)
  if (loop !== null) rewireEdge(loop, rename)
}

function rewireReads(node: AlgorithmBlock, rename: Rename) {
  node.input.forEach((input, index) => {
    node.input[index] = rename(input)
  })
  const kind = node.type
  if (kind.kind === 'Axes')
    for (const axis of kind.axes) if (axis.inputId) axis.inputId = rename(axis.inputId)
  if (kind.kind === 'ChangeVariable') kind.variables = renamedRecord(kind.variables, rename)
  const range = loopRangeOf(kind)
  if (range !== undefined) for (const part of RANGE_PARTS) range[part] = rename(range[part])
  if (kind.kind !== 'SearchLoop' || kind.candidates.kind !== 'Listed') return
  for (const candidate of kind.candidates.candidates)
    for (const [slot, source] of Object.entries(candidate.inputs))
      candidate.inputs[slot] = rename(source)
}

function rewireEdge(loop: AlgorithmBlock, rename: Rename) {
  const kind = loop.type
  if (!isLoop(kind)) return
  if (kind.kind === 'RepeatLoop')
    for (const rule of kind.breakWhen) {
      rule.inputId = rename(rule.inputId)
      rule.comparedTo = rename(rule.comparedTo)
    }
  else kind.bestOutput = rename(kind.bestOutput)
  for (const output of kind.outputs) output.from = rename(output.from)
}

// A variable change names the variables it sets by id too (`savings.balance`): both sides follow,
// in their order. The same record when nothing is renamed.
function renamedRecord(record: Record<string, string>, rename: Rename): Record<string, string> {
  const entries = Object.entries(record)
  const renamed = entries.map(([key, source]) => [
    rename(key),
    rename(source),
  ])
  const changed = renamed.some(
    ([key, source], index) => key !== entries[index][0] || source !== entries[index][1],
  )
  return changed ? Object.fromEntries(renamed) : record
}
