import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { connectInput } from './connectInput'
import type { InputPlace } from './inputRowsOf'

/**
 * Puts a constant [name] = [value], no unit, on the canvas of [nodes] and points the row at [place]
 * of [block] at it, instead of what it read; [name] must be free there. Its place and size stay 0:
 * the editor shows it in that row, never as a card.
 */
export function addConstant(
  nodes: AlgorithmBlock[],
  block: AlgorithmBlock,
  place: InputPlace,
  name: string,
  value: number,
) {
  nodes.push({
    name: {
      id: name,
    },
    type: {
      kind: 'Constant',
      value,
      unitLabel: '',
    },
    input: [],
    uiPosX: 0,
    uiPosY: 0,
    minWidth: 0,
    minHeight: 0,
  })
  connectInput(block, place, name)
}
