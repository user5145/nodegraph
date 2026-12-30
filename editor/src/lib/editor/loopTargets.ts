import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { blockKey } from './blockKey'
import { isLoop } from './isLoop'

/** A loop new blocks can go into: its block key, and its path for people (`savings › search`). */
export type LoopTarget = {
  key: string
  label: string
}

/** Every loop in [nodes], nested ones included, outer loops before the loops inside them. */
export function loopTargets(nodes: AlgorithmBlock[], path: string[] = []): LoopTarget[] {
  return nodes.flatMap((node) => {
    const kind = node.type
    if (!isLoop(kind)) return []
    const inner = [
      ...path,
      node.name.id,
    ]
    return [
      {
        key: blockKey(path, node.name.id),
        label: inner.join(' › '),
      },
      ...loopTargets(kind.nodes, inner),
    ]
  })
}
