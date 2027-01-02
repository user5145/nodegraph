import type { AlgorithmBlock, AlgorithmDefinition } from '$lib/editor/algorithmDefinition'

export const lambda = (name: string, inputs: string[], x = 0, y = 0): AlgorithmBlock => ({
  name: name,
  type: {
    kind: 'HostDynamicBlock',
    expectedInputs: [],
    mockWasm: '',
    mockSource: '',
    mockSourceSha256: '',
  },
  input: inputs,
  uiPosX: x,
  uiPosY: y,
  minWidth: 0,
  minHeight: 0,
})

/** A code block running its own Wasm, with none built yet. */
export const codeBlock = (name: string, inputs: string[], x = 0, y = 0): AlgorithmBlock => ({
  name: name,
  type: {
    kind: 'WasmDynamicBlock',
    expectedInputs: [],
    calculateWasm: '',
    calculateSource: '',
    calculateSourceSha256: '',
  },
  input: inputs,
  uiPosX: x,
  uiPosY: y,
  minWidth: 0,
  minHeight: 0,
})

export const threshold = (name: string, inputs: string[], x = 0, y = 0): AlgorithmBlock => ({
  name: name,
  type: {
    kind: 'Threshold',
    value: 75,
    unitLabel: '%',
  },
  input: inputs,
  uiPosX: x,
  uiPosY: y,
  minWidth: 0,
  minHeight: 0,
})

const arithmetic =
  (kind: 'Sum' | 'Multiply' | 'Divide') =>
  (name: string, inputs: string[], x = 0, y = 0): AlgorithmBlock => ({
    name: name,
    type: {
      kind,
      unitLabel: '',
    },
    input: inputs,
    uiPosX: x,
    uiPosY: y,
    minWidth: 0,
    minHeight: 0,
  })

export const sum = arithmetic('Sum')
export const product = arithmetic('Multiply')
export const quotient = arithmetic('Divide')

/** A constant, as the editor adds one: no place or size of its own. */
export const constant = (name: string, value: number, unitLabel = ''): AlgorithmBlock => ({
  name: name,
  type: {
    kind: 'Constant',
    value,
    unitLabel,
  },
  input: [],
  uiPosX: 0,
  uiPosY: 0,
  minWidth: 0,
  minHeight: 0,
})

/** A variable change passing [input] on and setting [variables] for the blocks after it. */
export const changeVariable = (
  name: string,
  input: string,
  variables: Record<string, string>,
  x = 0,
  y = 0,
): AlgorithmBlock => ({
  name: name,
  type: {
    kind: 'ChangeVariable',
    variables,
  },
  input: [
    input,
  ],
  uiPosX: x,
  uiPosY: y,
  minWidth: 0,
  minHeight: 0,
})

/**
 * A cut-down savings plan: one repeat loop carrying balance and month until the balance reaches a
 * goal, with a lambda, a threshold, a table and a variable change inside.
 */
export const savingsDefinition = (): AlgorithmDefinition => ({
  name: 'savings-plan',
  nodes: [
    {
      name: 'savings',
      type: {
        kind: 'RepeatLoop',
        variables: {
          balance: {
            kind: 'NumberValue',
            value: 0,
          },
          month: {
            kind: 'NumberValue',
            value: 1,
          },
        },
        breakWhen: [
          {
            condition: 'AtLeast',
            inputId: 'carry',
            comparedTo: 'goal',
          },
        ],
        nodes: [
          lambda(
            'interest',
            [
              'savings.balance',
              'rate',
            ],
            20,
            20,
          ),
          threshold(
            'bonus',
            [
              'interest',
              'highBonus',
              'lowBonus',
            ],
            300,
            20,
          ),
          {
            name: 'fee',
            type: {
              kind: 'Axes',
              axes: [
                {
                  nameId: 'months',
                  inputId: 'savings.month',
                  clampMaxValue: null,
                  clampMinValue: null,
                  unitLabel: 'mo',
                },
                {
                  nameId: 'factor',
                  inputId: null,
                  clampMaxValue: null,
                  clampMinValue: null,
                  unitLabel: '×',
                },
              ],
              outputAxis: 'factor',
              points: [],
              interpolation: 'Step',
              outOfRange: 'Off',
            },
            input: [],
            uiPosX: 20,
            uiPosY: 200,
            minWidth: 0,
            minHeight: 0,
          },
          lambda(
            'nextBalance',
            [
              'savings.balance',
              'bonus',
              'fee',
            ],
            560,
            20,
          ),
          sum(
            'nextMonth',
            [
              'savings.month',
              'oneMonth',
            ],
            300,
            200,
          ),
          changeVariable(
            'carry',
            'nextBalance',
            {
              'savings.balance': 'nextBalance',
              'savings.month': 'nextMonth',
            },
            840,
            20,
          ),
          constant('oneMonth', 1, 'mo'),
          constant('goal', 10000),
        ],
        outputs: [
          {
            name: 'nextBalance',
            from: 'carry',
          },
        ],
      },
      input: [],
      uiPosX: 20,
      uiPosY: 20,
      minWidth: 0,
      minHeight: 0,
    },
    lambda(
      'report',
      [
        'savings.nextBalance',
      ],
      20,
      1000,
    ),
  ],
})
