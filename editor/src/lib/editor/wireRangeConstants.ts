import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { addConstant } from './addConstant'
import { loopRangeOf } from './loopRangeOf'
import { numberedName } from './numberedName'
import { RANGE_PARTS, RANGE_WORDS, type RangePart } from './rangePart'
import type { Scope } from './scopeOf'
import { takenBlockNames } from './takenBlockNames'

const STARTING_VALUES: Record<RangePart, number> = {
  start: 1,
  end: 10,
  interval: 1,
}

/**
 * Gives [loop], just put on the canvas of [nodes] with [scope], a constant for each part of its
 * range, if it is a search over one: 1 to 10 every 1, named after the loop and the part
 * (`search1From`, `search1To`, `search1Every`), numbered when a block anywhere in the definition
 * whose top level is [everywhere] has the name, so a new search is valid at once and only its
 * values need editing. A repeat loop and listed candidates have no range.
 */
export function wireRangeConstants(
  nodes: AlgorithmBlock[],
  loop: AlgorithmBlock,
  scope: Scope,
  everywhere: AlgorithmBlock[],
) {
  if (loopRangeOf(loop.type) === undefined) return
  for (const part of RANGE_PARTS) {
    const word = RANGE_WORDS[part]
    const name = numberedName(
      `${loop.name}${word[0].toUpperCase()}${word.slice(1)}`,
      takenBlockNames(nodes, scope, everywhere),
    )
    addConstant(
      nodes,
      loop,
      {
        kind: 'range',
        part,
      },
      name,
      STARTING_VALUES[part],
    )
  }
}
