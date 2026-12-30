import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'

export type NewBlockKind =
  | 'Threshold'
  | 'Axes'
  | 'Sum'
  | 'Multiply'
  | 'Divide'
  | 'Lambda'
  | 'RepeatLoop'
  | 'SearchLoop'

// Inputs that keep their place connected or not: a threshold's three, a division's dividend.
const FIXED_PLACES: Partial<Record<NewBlockKind, number>> = {
  Threshold: 3,
  Divide: 1,
}

/**
 * A new block with settings a person can start from. Its inputs aren't connected yet, and a new
 * loop is empty: the library refuses loose ends until they are.
 */
export function newBlock(kind: NewBlockKind, name: string, x: number, y: number): AlgorithmBlock {
  return {
    name: {
      id: name,
    },
    type: kindOf(kind, name),
    input: Array.from(
      {
        length: FIXED_PLACES[kind] ?? 0,
      },
      () => ({
        id: '',
      }),
    ),
    uiPosX: x,
    uiPosY: y,
    // No minimum: the card is as big as what it holds until resized.
    minWidth: 0,
    minHeight: 0,
  }
}

function kindOf(kind: NewBlockKind, name: string): AlgorithmBlock['type'] {
  switch (kind) {
    case 'Threshold':
      return {
        kind: 'Threshold',
        value: 0,
        unitLabel: '',
      }
    case 'Sum':
    case 'Multiply':
    case 'Divide':
      return {
        kind,
        unitLabel: '',
      }
    case 'Lambda':
      // The host must pass a lambda under this id, named after the block.
      return {
        kind: 'Lambda',
        lambdaId: {
          id: name,
        },
      }
    case 'RepeatLoop':
      return {
        kind: 'RepeatLoop',
        range: rangeOf('run'),
        inputs: [],
        variables: [],
        breakWhen: [],
        nodes: [],
        outputs: [],
      }
    case 'SearchLoop':
      return {
        kind: 'SearchLoop',
        compareBy: 'HIGHER_WINS',
        score: {
          id: '',
        },
        inputs: [],
        candidates: {
          kind: 'Ranged',
          range: rangeOf('value'),
        },
        nodes: [],
        outputs: [],
      }
    case 'Axes':
      return {
        kind: 'Axes',
        axes: [
          {
            nameId: {
              id: 'x',
            },
            inputId: {
              id: '',
            },
            clampMinValue: null,
            clampMaxValue: null,
            unitLabel: '',
          },
          {
            nameId: {
              id: 'y',
            },
            inputId: null,
            clampMinValue: null,
            clampMaxValue: null,
            unitLabel: '',
          },
        ],
        outputAxis: {
          id: 'y',
        },
        points: [
          pointOf(0, 0),
          pointOf(1, 1),
        ],
        interpolation: 'LINEAR',
        outOfRange: 'OFF',
      }
  }
}

function pointOf(x: number, y: number) {
  return {
    coord: [
      {
        value: x,
        axisId: {
          id: 'x',
        },
      },
      {
        value: y,
        axisId: {
          id: 'y',
        },
      },
    ],
  }
}

// Unconnected here: adding the loop to a canvas wires each part to a constant there, 1 to 10 every 1,
// each changed on its row of the loop's card (wireRangeConstants).
function rangeOf(id: string) {
  return {
    id: {
      id,
    },
    unitLabel: '',
    start: {
      id: '',
    },
    end: {
      id: '',
    },
    interval: {
      id: '',
    },
  }
}
