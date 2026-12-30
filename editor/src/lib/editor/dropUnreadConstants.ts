import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import { edgeRowsOf } from './edgeRowsOf'
import { isLoop } from './isLoop'
import { readsOf } from './readsOf'

/**
 * Takes off the canvas of [nodes], and every canvas inside it, the constants nothing there reads any
 * more: a constant belongs to the row reading it, so it goes when that row lets go of it or its block
 * goes. [loop] is the loop the canvas is the inside of, whose inner edge reads from it too.
 */
export function dropUnreadConstants(nodes: AlgorithmBlock[], loop: BlockKind | null) {
  const edgeReads = (loop === null ? [] : edgeRowsOf(loop)).flatMap((row) =>
    row.kind === 'port' && row.id !== ''
      ? [
          row.id,
        ]
      : [],
  )
  const read = new Set([
    ...nodes.flatMap(readsOf),
    ...edgeReads,
  ])
  // Rebuilt once rather than spliced per constant, which would be quadratic.
  const kept = nodes.filter((node) => node.type.kind !== 'Constant' || read.has(node.name.id))
  if (kept.length < nodes.length) nodes.splice(0, nodes.length, ...kept)
  for (const node of nodes) {
    if (isLoop(node.type)) dropUnreadConstants(node.type.nodes, node.type)
  }
}
