import type { AlgorithmBlock, AlgorithmDefinition } from '$lib/editor/algorithmDefinition'

export const lambda = (name: string, inputs: string[], x = 0, y = 0): AlgorithmBlock => ({
  name: name,
  type: {
    kind: 'HostDynamicBlock',
    expectedInputs: [],
    mockWasm: '',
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

/** A cut-down savings plan: one repeat loop over months, carrying balance, with a lambda, a threshold and a table inside. */
export const savingsDefinition = (): AlgorithmDefinition => ({
  name: 'savings-plan',
  nodes: [
    {
      name: 'savings',
      type: {
        kind: 'RepeatLoop',
        range: {
          id: 'month',
          unitLabel: 'mo',
          start: 'savingsStart',
          end: 'savingsEnd',
          interval: 'savingsStep',
        },
        inputs: [],
        variables: [
          {
            name: 'balance',
            start: 'deposit',
            update: 'nextBalance',
          },
        ],
        breakWhen: [],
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
                  inputId: 'month',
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
        ],
        outputs: [
          {
            name: 'nextBalance',
            from: 'nextBalance',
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
    constant('savingsStart', 1, 'mo'),
    constant('savingsEnd', 360, 'mo'),
    constant('savingsStep', 1, 'mo'),
  ],
})
