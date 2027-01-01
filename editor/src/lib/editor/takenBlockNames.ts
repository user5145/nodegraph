import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { allBlockNames } from './allBlockNames'
import type { Scope } from './scopeOf'

/**
 * The names a new block on the canvas of [nodes] with [scope] can't take: a block's there or
 * anywhere in the definition whose top level is [everywhere], so a name always means one block;
 * and one the canvas reads as a loop value, a value around the loop or a host input, whose reads
 * the new block would take over.
 */
export function takenBlockNames(
  nodes: AlgorithmBlock[],
  scope: Scope,
  everywhere: AlgorithmBlock[],
): ReadonlySet<string> {
  return new Set([
    ...nodes.map((node) => node.name),
    ...allBlockNames(everywhere),
    ...scope.loopValues,
    ...scope.around,
    ...scope.runInputs,
  ])
}
