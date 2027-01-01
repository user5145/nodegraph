import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { isLoop } from './isLoop'

/** What a block makes readable beside it: its name, or a loop's `loop.output` values and a search's `loop.winner`. */
export function exportsOf(node: AlgorithmBlock): string[] {
  const kind = node.type
  if (!isLoop(kind))
    return [
      node.name,
    ]
  const outputs = kind.outputs.map((output) => `${node.name}.${output.name}`)
  return kind.kind === 'SearchLoop'
    ? [
        `${node.name}.winner`,
        ...outputs,
      ]
    : outputs
}
