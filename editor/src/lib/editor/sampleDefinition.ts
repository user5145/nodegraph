import type {
  AlgorithmBlock,
  AlgorithmDefinition,
  BlockKind,
} from '$lib/editor/algorithmDefinition'
import { placeConstant } from './placeConstant'

/**
 * What the editor opens with: three blocks in a row, fed by the host inputs a and b. total adds
 * them, double multiplies the sum by 2, and capped passes double on, or 100 when double is above
 * 100. A new copy each time, so changes to one never reach the next.
 */
export function sampleDefinition(): AlgorithmDefinition {
  const nodes = [
    card(
      'total',
      {
        kind: 'Sum',
        unitLabel: '',
      },
      [
        'a',
        'b',
      ],
      20,
    ),
    card(
      'double',
      {
        kind: 'Multiply',
        unitLabel: '',
      },
      [
        'total',
        'two',
      ],
      300,
    ),
    card(
      'capped',
      {
        kind: 'Threshold',
        value: 100,
        unitLabel: '',
      },
      [
        'double',
        'limit',
        'double',
      ],
      580,
    ),
  ]
  placeConstant(nodes, 'two', 2)
  placeConstant(nodes, 'limit', 100)
  return {
    name: 'sample',
    nodes,
  }
}

// Side by side along the top: a card is 240 wide, with 40 between cards.
function card(name: string, type: BlockKind, input: string[], x: number): AlgorithmBlock {
  return {
    name,
    type,
    input,
    uiPosX: x,
    uiPosY: 20,
    minWidth: 0,
    minHeight: 0,
  }
}
