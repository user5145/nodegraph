import type { AlgorithmBlock, BreakRule } from '$lib/editor/algorithmDefinition'
import { freeBlockName } from './freeBlockName'
import { placeConstant } from './placeConstant'
import type { Scope } from './scopeOf'

/**
 * Makes the stop rule [rule], on the inner edge of the loop holding [nodes], compare with [value].
 * The constant it compares with takes the value; a rule comparing with anything else gets a new
 * constant inside the loop, under a name free in [scope], the scope of the loop's canvas, and
 * anywhere in the definition whose top level is [everywhere].
 */
export function compareWithNumber(
  nodes: AlgorithmBlock[],
  rule: BreakRule,
  value: number,
  scope: Scope,
  everywhere: AlgorithmBlock[],
) {
  const compared = nodes.find((node) => node.name === rule.comparedTo)?.type
  if (compared?.kind === 'Constant') {
    compared.value = value
    return
  }
  const name = freeBlockName('Constant', nodes, scope, everywhere)
  placeConstant(nodes, name, value)
  rule.comparedTo = name
}
