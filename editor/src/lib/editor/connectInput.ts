import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import type { InputPlace } from './inputRowsOf'
import { loopRangeOf } from './loopRangeOf'

/**
 * Points the input row at [place] of [block] at [id], or disconnects it when [id] is ''. Only
 * connected inputs are kept where their count is free:
 * - A lambda's, a sum's or a product's disconnected input goes, and the ones after it move up. The
 *   host reads a lambda's by id; a sum or product takes them all, so none counts places.
 * - A division's disconnected divisor goes the same way, but its dividend stays in its place: order
 *   matters in a division, so a divisor never becomes the dividend by itself.
 * - A threshold's three inputs stay in their places, connected or not, and so does the input a
 *   variable change passes on.
 * - A variable change's disconnected variable goes: the change no longer sets it.
 * - A search range's start, end and interval stay, connected or not: the range needs all three.
 * Connecting the spare row adds an input.
 */
export function connectInput(block: AlgorithmBlock, place: InputPlace, id: string) {
  const kind = block.type
  if (place.kind === 'input') {
    if (id === '' && goesWhenDisconnected(kind, place.index)) block.input.splice(place.index, 1)
    else block.input[place.index] = id
  } else if (place.kind === 'axis' && kind.kind === 'Axes') kind.axes[place.index].inputId = id
  else if (place.kind === 'range') {
    const range = loopRangeOf(kind)
    if (range !== undefined) range[place.part] = id
  } else if (place.kind === 'change' && kind.kind === 'ChangeVariable') {
    if (id === '') delete kind.variables[place.variable]
    else kind.variables[place.variable] = id
  } else if (place.kind === 'spare' && id !== '') addInput(block, id)
}

function goesWhenDisconnected(kind: BlockKind, index: number): boolean {
  switch (kind.kind) {
    case 'HostDynamicBlock':
    case 'WasmDynamicBlock':
    case 'Sum':
    case 'Multiply':
      return true
    case 'Divide':
      return index > 0
    default:
      return false
  }
}

function addInput(block: AlgorithmBlock, id: string) {
  // The spare row of a division is always a divisor, even before the dividend's place is stored.
  if (block.type.kind === 'Divide' && block.input.length === 0) block.input.push('')
  block.input.push(id)
}
