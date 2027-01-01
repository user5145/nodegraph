import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { isLoop } from './isLoop'

/**
 * Where a block named [name] stands in [nodes], at any depth: for each one, the loop names from
 * [path] down to its canvas. Empty when no block has the name.
 */
export function blockPathsNamed(
  nodes: AlgorithmBlock[],
  name: string,
  path: string[] = [],
): string[][] {
  return nodes.flatMap((node) => {
    const here =
      node.name === name
        ? [
            path,
          ]
        : []
    const kind = node.type
    if (!isLoop(kind)) return here
    return [
      ...here,
      ...blockPathsNamed(kind.nodes, name, [
        ...path,
        node.name,
      ]),
    ]
  })
}
