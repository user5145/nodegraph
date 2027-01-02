import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import type { Scope } from './scopeOf'
import { takenBlockNames } from './takenBlockNames'

const BASES: Record<BlockKind['kind'], string> = {
  Constant: 'constant',
  Threshold: 'threshold',
  Sum: 'sum',
  Multiply: 'product',
  Divide: 'quotient',
  Axes: 'table',
  HostDynamicBlock: 'lambda',
  WasmDynamicBlock: 'code',
  RepeatLoop: 'repeat',
  SearchLoop: 'search',
  ChangeVariable: 'change',
}

/**
 * The first of threshold1, threshold2… (by [kind]) that no block has, on the canvas of [nodes] or
 * anywhere in the definition whose top level is [everywhere], and that the canvas doesn't read as a
 * loop value, a value around the loop or a host input, so the new block takes no reads over.
 */
export function freeBlockName(
  kind: BlockKind['kind'],
  nodes: AlgorithmBlock[],
  scope: Scope,
  everywhere: AlgorithmBlock[],
): string {
  const taken = takenBlockNames(nodes, scope, everywhere)
  let number = 1
  while (taken.has(`${BASES[kind]}${number}`)) number++
  return `${BASES[kind]}${number}`
}
