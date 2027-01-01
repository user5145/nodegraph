import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { connectInput } from './connectInput'
import type { InputPlace } from './inputRowsOf'
import { placeConstant } from './placeConstant'

/**
 * Puts a constant [name] = [value] on the canvas of [nodes] and points the row at [place] of
 * [block] at it, instead of what it read; [name] must be free there.
 */
export function addConstant(
  nodes: AlgorithmBlock[],
  block: AlgorithmBlock,
  place: InputPlace,
  name: string,
  value: number,
) {
  placeConstant(nodes, name, value)
  connectInput(block, place, name)
}
