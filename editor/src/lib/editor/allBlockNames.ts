import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { isLoop } from './isLoop'

/** Every block name in [nodes], at any depth, constants included. */
export function allBlockNames(nodes: AlgorithmBlock[]): string[] {
  return nodes.flatMap((node) =>
    isLoop(node.type)
      ? [
          node.name,
          ...allBlockNames(node.type.nodes),
        ]
      : [
          node.name,
        ],
  )
}
