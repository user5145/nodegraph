import type { AlgorithmBlock, AlgorithmDefinition } from '$lib/editor/algorithmDefinition'

const id = (value: string) => ({
  id: value,
})

export const lambda = (name: string, inputs: string[], x = 0, y = 0): AlgorithmBlock => ({
  name: id(name),
  type: {
    kind: 'Lambda',
    lambdaId: id(name),
  },
  input: inputs.map(id),
  uiPosX: x,
  uiPosY: y,
  minWidth: 0,
  minHeight: 0,
})

export const threshold = (name: string, inputs: string[], x = 0, y = 0): AlgorithmBlock => ({
  name: id(name),
  type: {
    kind: 'Threshold',
    value: 75,
    unitLabel: '%',
  },
  input: inputs.map(id),
  uiPosX: x,
  uiPosY: y,
  minWidth: 0,
  minHeight: 0,
})

const arithmetic =
  (kind: 'Sum' | 'Multiply' | 'Divide') =>
  (name: string, inputs: string[], x = 0, y = 0): AlgorithmBlock => ({
    name: id(name),
    type: {
      kind,
      unitLabel: '',
    },
    input: inputs.map(id),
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
  name: id(name),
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
  version: '1',
  nodes: [
    {
      name: id('savings'),
      type: {
        kind: 'RepeatLoop',
        range: {
          id: id('month'),
          unitLabel: 'mo',
          start: id('savingsStart'),
          end: id('savingsEnd'),
          interval: id('savingsStep'),
        },
        inputs: [],
        variables: [
          {
            name: id('balance'),
            start: id('deposit'),
            update: id('nextBalance'),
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
            name: id('fee'),
            type: {
              kind: 'Axes',
              axes: [
                {
                  nameId: id('months'),
                  inputId: id('month'),
                  clampMaxValue: null,
                  clampMinValue: null,
                  unitLabel: 'mo',
                },
                {
                  nameId: id('factor'),
                  inputId: null,
                  clampMaxValue: null,
                  clampMinValue: null,
                  unitLabel: '×',
                },
              ],
              outputAxis: id('factor'),
              points: [],
              interpolation: 'STEP',
              outOfRange: 'OFF',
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
            name: id('nextBalance'),
            from: id('nextBalance'),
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
