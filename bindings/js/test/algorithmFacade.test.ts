import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  AlgorithmFacade,
  type AlgorithmNodeDto,
  BreakCondition,
  type HashSha256,
  HashStrategy,
  type HostLambda,
  type InputId,
  InputValueDto,
  NodeKindDto,
  type RunOutcome,
  RunOutcome_Tags,
  ValidationStatus_Tags,
} from '../generated/index'

const MAX_LOOP_RUNS = 100

/**
 * Doubles the sum of every value it gets: a lambda of the library's lambda WIT world, as Wasm text,
 * which the library compiles like Wasm bytes. Copied out of Node's buffer pool, so it's just the file.
 */
const DOUBLE_THE_SUM = new Uint8Array(readFileSync(new URL('../../../lib/tests/fixtures/double_the_sum.wat', import.meta.url))).buffer

const noVariables = new Map<InputId, InputValueDto>()
const noLambdas = new Map<InputId, HostLambda>()
const noHashes = new Map<InputId, HashSha256>()

const number = (value: number) => new InputValueDto.NumberValue(value)

const node = (name: string, kind: NodeKindDto, input: string[] = []): AlgorithmNodeDto => ({
  name,
  kind,
  input,
  uiPosX: 0,
  uiPosY: 0,
  minWidth: 0,
  minHeight: 0,
})

const constant = (name: string, value: number) =>
  node(
    name,
    new NodeKindDto.Constant({
      value,
      unitLabel: '',
    }),
  )

const sum = (name: string, input: string[]) =>
  node(
    name,
    new NodeKindDto.Sum({
      unitLabel: '',
    }),
    input,
  )

const wasmBlock = (name: string, input: string[]) =>
  node(
    name,
    new NodeKindDto.WasmDynamicBlock({
      expectedInputs: [],
      calculateWasm: DOUBLE_THE_SUM,
      calculateSource: '',
      calculateSourceSha256: '',
    }),
    input,
  )

const hostBlock = (name: string, input: string[]) =>
  node(
    name,
    new NodeKindDto.HostDynamicBlock({
      expectedInputs: [],
      mockWasm: DOUBLE_THE_SUM,
      mockSource: '',
      mockSourceSha256: '',
    }),
    input,
  )

/** A repeat loop adding one to its variable `i` each run, stopping once `i` reaches `stopAt`. */
const countingLoop = (stopAt: number) =>
  node(
    'count',
    new NodeKindDto.RepeatLoop({
      variables: new Map([
        [
          'i',
          number(0),
        ],
      ]),
      breakWhen: [
        {
          condition: BreakCondition.AtLeast,
          inputId: 'count.i',
          comparedTo: 'limit',
        },
      ],
      nodes: [
        constant('one', 1),
        constant('limit', stopAt),
        sum('next', [
          'count.i',
          'one',
        ]),
        node(
          'step',
          new NodeKindDto.ChangeVariable({
            variables: new Map([
              [
                'count.i',
                'next',
              ],
            ]),
          }),
          [
            'next',
          ],
        ),
      ],
      outputs: [
        {
          name: 'total',
          from: 'step',
        },
      ],
    }),
  )

const run = (
  nodes: AlgorithmNodeDto[],
  variables = noVariables,
  lambdas = noLambdas,
  mockHost = false,
  wasmHashes = noHashes,
  hashStrategy = HashStrategy.Off,
): RunOutcome =>
  new AlgorithmFacade(MAX_LOOP_RUNS).run(
    {
      nodes,
    },
    variables,
    lambdas,
    wasmHashes,
    hashStrategy,
    mockHost,
  )

const blockValue = (outcome: RunOutcome, name: string) =>
  outcome.tag === RunOutcome_Tags.Completed ? outcome.inner.values.get(name)?.inner[0] : undefined

const reasonOf = (outcome: RunOutcome) =>
  outcome.tag === RunOutcome_Tags.Stopped ? outcome.inner.reason : undefined

describe('AlgorithmFacade', () => {
  it('given two constants and their sum, when run, then it completes with the total', () => {
    // given
    const nodes = [
      constant('a', 2),
      constant('b', 3),
      sum('total', [
        'a',
        'b',
      ]),
    ]

    // when
    const outcome = run(nodes)

    // then
    expect(blockValue(outcome, 'total')).toBe(5)
  })

  it('given a repeat loop, when run, then it runs until a stop rule holds', () => {
    // given
    const nodes = [
      countingLoop(3),
      sum('result', [
        'count.total',
      ]),
    ]

    // when
    const outcome = run(nodes)

    // then
    expect(blockValue(outcome, 'result')).toBe(3)
  })

  it('given a Wasm block, when run, then its calculate gives the value', () => {
    // given
    const nodes = [
      constant('half', 21),
      wasmBlock('double', [
        'half',
      ]),
    ]

    // when
    const outcome = run(nodes)

    // then
    expect(blockValue(outcome, 'double')).toBe(42)
  })

  it('given a host block, when run, then its JavaScript lambda gets its inputs and the variables', () => {
    // given
    const nodes = [
      constant('base', 10),
      hostBlock('lambda', [
        'base',
      ]),
    ]
    const baseTimesRate: HostLambda = {
      calculate: (inputs) =>
        number((inputs.get('base')?.inner[0] ?? 0) * (inputs.get('rate')?.inner[0] ?? 0)),
    }

    // when
    const outcome = run(
      nodes,
      new Map([
        [
          'rate',
          number(3),
        ],
      ]),
      new Map([
        [
          'lambda',
          baseTimesRate,
        ],
      ]),
    )

    // then
    expect(blockValue(outcome, 'lambda')).toBe(30)
  })

  it('given a JavaScript lambda that throws, when run, then the run stops with what it threw', () => {
    // given
    const nodes = [
      hostBlock('lambda', []),
    ]
    const failing: HostLambda = {
      calculate: () => {
        throw new Error('the weather service timed out')
      },
    }

    // when
    const outcome = run(
      nodes,
      noVariables,
      new Map([
        [
          'lambda',
          failing,
        ],
      ]),
    )

    // then
    expect(reasonOf(outcome)).toContain('lambda: its lambda failed:')
    expect(reasonOf(outcome)).toContain('the weather service timed out')
  })

  it('given a mocked host, when a host block runs, then its mock Wasm stands in', () => {
    // given
    const nodes = [
      constant('half', 21),
      hostBlock('lambda', [
        'half',
      ]),
    ]

    // when
    const outcome = run(nodes, noVariables, noLambdas, true)

    // then
    expect(blockValue(outcome, 'lambda')).toBe(42)
  })

  it('given a mocked host and a variable, when a host block runs, then its mock gets the variable too', () => {
    // given: the mock doubles the sum of every value it gets
    const nodes = [
      constant('half', 21),
      hostBlock('lambda', [
        'half',
      ]),
    ]
    const variables = new Map([
      [
        'rate',
        number(3),
      ],
    ])

    // when
    const outcome = run(nodes, variables, noLambdas, true)

    // then: (21 + 3) × 2, as a host lambda would get both
    expect(blockValue(outcome, 'lambda')).toBe(48)
  })

  it('given a valid definition, when validated, then it is ok', () => {
    // given
    const nodes = [
      constant('a', 2),
      sum('total', [
        'a',
      ]),
    ]

    // when
    const status = new AlgorithmFacade(MAX_LOOP_RUNS).validate({
      nodes,
    })

    // then
    expect(status.tag).toBe(ValidationStatus_Tags.Ok)
  })

  it('given a loop limit that is not a whole u32, when the facade is made, then it throws', () => {
    // given
    const limits = [
      -1,
      1.5,
      Number.NaN,
      2 ** 32,
    ]

    // when
    const attempts = limits.map((limit) => () => new AlgorithmFacade(limit))

    // then
    for (const attempt of attempts) {
      expect(attempt).toThrow(/maxLoopRuns must be a whole number from 0 to 4294967295/)
    }
  })

  it('given the JSON of a sum and a host block, when run, then the lambda gets the sum', () => {
    // given
    const double: HostLambda = {
      calculate: (inputs) => number((inputs.get('sum')?.inner[0] ?? 0) * 2),
    }

    // when
    const outcome = new AlgorithmFacade(MAX_LOOP_RUNS).runJson(
      SUM_AND_HOST_BLOCK_JSON,
      new Map([
        [
          'a',
          number(2),
        ],
        [
          'b',
          number(3),
        ],
      ]),
      new Map([
        [
          'double',
          double,
        ],
      ]),
      noHashes,
      HashStrategy.Off,
      false,
    )

    // then
    expect(blockValue(outcome, 'double')).toBe(10)
  })

  it('given JSON missing a field, when validated, then it throws naming the field', () => {
    // given
    const withoutPosition = SUM_AND_HOST_BLOCK_JSON.replace('"uiPosX": 0,', '')

    // when
    const validating = () => new AlgorithmFacade(MAX_LOOP_RUNS).validateJson(withoutPosition)

    // then
    expect(validating).toThrow(/missing field `uiPosX`/)
  })

  it('given a Wasm block and the SHA-256 of its module, when run with Crash, then it runs', async () => {
    // given
    const nodes = [
      constant('half', 21),
      wasmBlock('double', [
        'half',
      ]),
    ]
    const hashes = new Map([
      [
        'double',
        await crypto.subtle.digest('SHA-256', DOUBLE_THE_SUM),
      ],
    ])

    // when
    const outcome = run(nodes, noVariables, noLambdas, false, hashes, HashStrategy.Crash)

    // then
    expect(blockValue(outcome, 'double')).toBe(42)
  })

  it('given a Wasm block and another SHA-256, when run with Crash, then the whole run is rejected', async () => {
    // given
    const nodes = [
      constant('half', 21),
      wasmBlock('double', [
        'half',
      ]),
    ]
    const otherModule = new TextEncoder().encode('another module').buffer
    const hashes = new Map([
      [
        'double',
        await crypto.subtle.digest('SHA-256', otherModule),
      ],
    ])

    // when
    const outcome = run(nodes, noVariables, noLambdas, false, hashes, HashStrategy.Crash)

    // then
    expect(outcome.tag).toBe(RunOutcome_Tags.Rejected)
    expect(outcome.tag === RunOutcome_Tags.Rejected && outcome.inner.problems).toEqual([
      "double: its Wasm doesn't match the SHA-256 passed for it",
    ])
  })

  it('given a hash that is not 32 bytes, when run, then it throws before running', () => {
    // given
    const hashes = new Map([
      [
        'double',
        new Uint8Array(3).buffer,
      ],
    ])

    // when
    const running = () => run([], noVariables, noLambdas, false, hashes, HashStrategy.Crash)

    // then
    expect(running).toThrow(/a SHA-256 is 32 bytes; got 3/)
  })
})

/** What the editor exports for `sum` (adds the run variables `a` and `b`) and the host block `double`. */
const SUM_AND_HOST_BLOCK_JSON = `{
  "nodes": [
    {
      "name": "sum",
      "type": { "kind": "Sum", "unitLabel": "" },
      "input": ["a", "b"],
      "uiPosX": 0,
      "uiPosY": 0,
      "minWidth": 0,
      "minHeight": 0
    },
    {
      "name": "double",
      "type": { "kind": "HostDynamicBlock", "expectedInputs": [], "mockWasm": "", "mockSource": "", "mockSourceSha256": "" },
      "input": ["sum"],
      "uiPosX": 0,
      "uiPosY": 0,
      "minWidth": 0,
      "minHeight": 0
    }
  ]
}`
