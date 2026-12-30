import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { isLoop } from './isLoop'
import { rewireCanvas } from './rewireCanvas'

/**
 * Passes every id read inside [loop], in the loops nested in it too, through [rename]. A canvas
 * holding a block named [shadowedBy] is left alone, with all below it: there that name means the
 * block, not the loop.
 */
export function rewireInside(
  loop: AlgorithmBlock,
  shadowedBy: string,
  rename: (id: string) => string,
) {
  const kind = loop.type
  if (!isLoop(kind)) return
  if (kind.nodes.some((node) => node.name.id === shadowedBy)) return
  rewireCanvas(kind.nodes, loop, rename)
  for (const node of kind.nodes) rewireInside(node, shadowedBy, rename)
}
