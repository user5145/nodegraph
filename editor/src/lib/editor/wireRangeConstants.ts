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
 * range, 1 to 10 every 1, named after the range and the part (`runFrom`, `runTo`, `runEvery`), so a
 * new loop is valid at once and only its values need editing. Listed candidates have no range.
 */
export function wireRangeConstants(nodes: AlgorithmBlock[], loop: AlgorithmBlock, scope: Scope) {
  const range = loopRangeOf(loop.type)
  if (range === undefined) return
  for (const part of RANGE_PARTS) {
    const word = RANGE_WORDS[part]
    const name = numberedName(
      `${range.id.id}${word[0].toUpperCase()}${word.slice(1)}`,
      takenBlockNames(nodes, scope),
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
