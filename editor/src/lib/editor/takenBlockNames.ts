import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import type { Scope } from './scopeOf'

/**
 * The names a new block on the canvas of [nodes] with [scope] can't take: a block's there, or one
 * the canvas reads as a loop value, a value of a canvas around or a host input, whose reads the new
 * block would take over.
 */
export function takenBlockNames(nodes: AlgorithmBlock[], scope: Scope): ReadonlySet<string> {
  return new Set([
    ...nodes.map((node) => node.name),
    ...scope.loopValues,
    ...scope.around,
    ...scope.runInputs,
  ])
}
