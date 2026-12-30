import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import type { InputPlace } from './inputRowsOf'
import { isLoop, type LoopKind } from './isLoop'
import { loopRangeOf } from './loopRangeOf'
import { loopValuesOf } from './loopValuesOf'
import { NAME_RULES } from './nameRules'
import { numberedName } from './numberedName'

/**
 * Points the input row at [place] of [block] at [id], or disconnects it when [id] is ''. Only
 * connected inputs are kept where their count is free:
 * - A lambda's, a sum's or a product's disconnected input goes, and the ones after it move up. The
 *   host reads a lambda's by id; a sum or product takes them all, so none counts places.
 * - A division's disconnected divisor goes the same way, but its dividend stays in its place: order
 *   matters in a division, so a divisor never becomes the dividend by itself.
 * - A threshold's three inputs stay in their places, connected or not.
 * - A disconnected loop input goes. Blocks inside that read its name then read it from the host,
 *   as they did before it was added when it was named after a host input.
 * - A variable's start stays, connected or not: the variable needs one. So do a loop range's start,
 *   end and interval: the range needs all three.
 * Connecting the spare row adds an input: a loop's is named after what it reads.
 */
export function connectInput(block: AlgorithmBlock, place: InputPlace, id: string) {
  const kind = block.type
  if (place.kind === 'input') {
    if (id === '' && goesWhenDisconnected(kind, place.index)) block.input.splice(place.index, 1)
    else
      block.input[place.index] = {
        id,
      }
  } else if (place.kind === 'axis' && kind.kind === 'Axes')
    kind.axes[place.index].inputId = {
      id,
    }
  else if (place.kind === 'range') {
    const range = loopRangeOf(kind)
    if (range !== undefined)
      range[place.part] = {
        id,
      }
  } else if (place.kind === 'variableStart' && kind.kind === 'RepeatLoop')
    kind.variables[place.index].start = {
      id,
    }
  else if (place.kind === 'loopInput' && isLoop(kind)) {
    if (id === '') kind.inputs.splice(place.index, 1)
    else
      kind.inputs[place.index].source = {
        id,
      }
  } else if (place.kind === 'spare' && id !== '') addInput(block, id)
}

function goesWhenDisconnected(kind: BlockKind, index: number): boolean {
  switch (kind.kind) {
    case 'Lambda':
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
  const kind = block.type
  // The spare row of a division is always a divisor, even before the dividend's place is stored.
  if (kind.kind === 'Divide' && block.input.length === 0)
    block.input.push({
      id: '',
    })
  if (
    kind.kind === 'Lambda' ||
    kind.kind === 'Sum' ||
    kind.kind === 'Multiply' ||
    kind.kind === 'Divide'
  )
    block.input.push({
      id,
    })
  else if (isLoop(kind))
    kind.inputs.push({
      id: {
        id: freeLoopInputName(kind, id),
      },
      unitLabel: '',
      source: {
        id,
      },
    })
}

// `savings.tax` gives tax and `check.seen` gives seen. A name the loop already provides, a block
// inside has, or the library reserves gets a number.
function freeLoopInputName(loop: LoopKind, source: string): string {
  return numberedName(
    source.slice(source.lastIndexOf('.') + 1),
    new Set([
      ...loopValuesOf(loop),
      ...loop.nodes.map((node) => node.name.id),
      ...NAME_RULES.reserved,
    ]),
  )
}
