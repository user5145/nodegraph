import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { exportsOf } from './exportsOf'
import { isLoop } from './isLoop'

/**
 * The output rows a card shows below its input rows, each with a dot pipes leave from: one per value
 * a loop exports. Any other block has one output, its dot beside the header, so no rows.
 */
export function outputRowsOf(node: AlgorithmBlock): string[] {
  return isLoop(node.type) ? exportsOf(node) : []
}
