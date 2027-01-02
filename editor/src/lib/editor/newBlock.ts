import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { DEFAULT_LAMBDA_BUILD } from '$lib/lambda/defaultLambdaBuild'
import defaultLambdaSource from '../../../lambda/assemblyscript/lambda.ts?raw'

export type NewBlockKind =
  | 'Threshold'
  | 'Axes'
  | 'Sum'
  | 'Multiply'
  | 'Divide'
  | 'HostDynamicBlock'
  | 'WasmDynamicBlock'
  | 'RepeatLoop'
  | 'SearchLoop'
  | 'ChangeVariable'

// Inputs that keep their place connected or not: a threshold's three, a division's dividend, the
// input a variable change passes on.
const FIXED_PLACES: Partial<Record<NewBlockKind, number>> = {
  Threshold: 3,
  Divide: 1,
  ChangeVariable: 1,
}

/**
 * A new block with settings a person can start from. Its inputs aren't connected yet, and a new
 * loop is empty: the library refuses loose ends until they are.
 */
export function newBlock(kind: NewBlockKind, name: string, x: number, y: number): AlgorithmBlock {
  return {
    name,
    type: kindOf(kind),
    input: Array.from(
      {
        length: FIXED_PLACES[kind] ?? 0,
      },
      () => '',
    ),
    uiPosX: x,
    uiPosY: y,
    // No minimum: the card is as big as what it holds until resized.
    minWidth: 0,
    minHeight: 0,
  }
}

function kindOf(kind: NewBlockKind): AlgorithmBlock['type'] {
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
    case 'HostDynamicBlock':
      // The host must pass a lambda under the block's name; until then the default mock, already
      // built, stands in for it.
      return {
        kind: 'HostDynamicBlock',
        expectedInputs: [],
        mockWasm: DEFAULT_LAMBDA_BUILD.wasm,
        mockSource: defaultLambdaSource,
        mockSourceSha256: DEFAULT_LAMBDA_BUILD.sourceSha256,
      }
    case 'WasmDynamicBlock':
      // Runs its own code; it starts with the default, already built, so it runs at once.
      return {
        kind: 'WasmDynamicBlock',
        expectedInputs: [],
        calculateWasm: DEFAULT_LAMBDA_BUILD.wasm,
        calculateSource: defaultLambdaSource,
        calculateSourceSha256: DEFAULT_LAMBDA_BUILD.sourceSha256,
      }
    case 'RepeatLoop':
      return {
        kind: 'RepeatLoop',
        variables: {},
        breakWhen: [],
        nodes: [],
        outputs: [],
      }
    case 'SearchLoop':
      return {
        kind: 'SearchLoop',
        compareBy: 'HigherWins',
        bestOutput: '',
        // Unconnected here: adding the loop to a canvas wires each part to a constant there, 1 to 10
        // every 1, each changed on its row of the loop's card (wireRangeConstants).
        candidates: {
          kind: 'Ranged',
          start: '',
          end: '',
          interval: '',
        },
        nodes: [],
        outputs: [],
      }
    case 'ChangeVariable':
      return {
        kind: 'ChangeVariable',
        variables: {},
      }
    case 'Axes':
      return {
        kind: 'Axes',
        axes: [
          {
            nameId: 'x',
            inputId: '',
            clampMinValue: null,
            clampMaxValue: null,
            unitLabel: '',
          },
          {
            nameId: 'y',
            inputId: null,
            clampMinValue: null,
            clampMaxValue: null,
            unitLabel: '',
          },
        ],
        outputAxis: 'y',
        points: [
          pointOf(0, 0),
          pointOf(1, 1),
        ],
        interpolation: 'Linear',
        outOfRange: 'Off',
      }
  }
}

function pointOf(x: number, y: number) {
  return {
    coord: [
      {
        value: x,
        axisId: 'x',
      },
      {
        value: y,
        axisId: 'y',
      },
    ],
  }
}
