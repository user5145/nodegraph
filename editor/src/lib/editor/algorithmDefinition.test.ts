import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { codeBlock, savingsDefinition } from '$lib/editor/__fixtures__/savingsDefinition'
import { AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import { readJson } from '$lib/readJson'
import { writeJson } from '$lib/writeJson'

const block = (name: string, type: object) => ({
  name,
  type,
  input: [],
  uiPosX: 0,
  uiPosY: 0,
  minWidth: 0,
  minHeight: 0,
})

const repeatLoop = (nodes: object[]) =>
  block('savings', {
    variables: {},
    breakWhen: [],
    nodes,
    outputs: [],
    kind: 'RepeatLoop',
  })

const table = (inputId: string | null | undefined) =>
  block('interest', {
    axes: [
      {
        nameId: 'balance',
        inputId,
        clampMaxValue: null,
        clampMinValue: 0,
        unitLabel: 'EUR',
      },
    ],
    outputAxis: 'rate',
    points: [],
    interpolation: 'Linear',
    outOfRange: 'Clamp',
    kind: 'Axes',
  })

const fileOf = (...nodes: object[]) =>
  JSON.stringify({
    name: 'savings-plan',
    nodes,
  })

const imported = (text: string) => readJson(text, AlgorithmDefinition).ok

beforeEach(() => {
  vi.spyOn(console, 'debug').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the definition format', () => {
  it('given an exported definition, when imported and exported again, then the text is the same', () => {
    const exported = writeJson(savingsDefinition(), AlgorithmDefinition)

    const read = readJson(exported, AlgorithmDefinition)

    expect(read.ok && writeJson(read.value, AlgorithmDefinition)).toBe(exported)
  })

  it("given a block, when exported, then its kind is written after the kind's fields", () => {
    const exported = JSON.parse(writeJson(savingsDefinition(), AlgorithmDefinition))

    for (const node of exported.nodes) expect(Object.keys(node.type).at(-1)).toBe('kind')
  })

  it('given a block inside a loop with a field of the wrong type, when imported, then the file is refused', () => {
    const sum = block('total', {
      unitLabel: 'EUR',
      kind: 'Sum',
    })

    expect(
      imported(
        fileOf(
          repeatLoop([
            sum,
          ]),
        ),
      ),
    ).toBe(true)
    expect(
      imported(
        fileOf(
          repeatLoop([
            {
              ...sum,
              uiPosX: '12',
            },
          ]),
        ),
      ),
    ).toBe(false)
  })

  it('given a block of a kind the format does not have, when imported, then the file is refused', () => {
    expect(
      imported(
        fileOf(
          block('growth', {
            unitLabel: '',
            kind: 'Power',
          }),
        ),
      ),
    ).toBe(false)
  })

  it('given a table axis, when imported, then its input may be null but not left out', () => {
    expect(imported(fileOf(table('balance')))).toBe(true)
    expect(imported(fileOf(table(null)))).toBe(true)
    expect(imported(fileOf(table(undefined)))).toBe(false)
  })

  it('given a repeat loop, when exported, then its variables map names to starting numbers, its stop rule compares with a block, and its variable change maps variables to what they get, as the library reads them', () => {
    const exported = JSON.parse(writeJson(savingsDefinition(), AlgorithmDefinition))

    const savings = exported.nodes[0].type
    const carry = savings.nodes.find((node: { name: string }) => node.name === 'carry')

    expect(savings.variables).toEqual({
      balance: {
        kind: 'NumberValue',
        value: 0,
      },
      month: {
        kind: 'NumberValue',
        value: 1,
      },
    })
    expect(savings.breakWhen).toEqual([
      {
        condition: 'AtLeast',
        inputId: 'carry',
        comparedTo: 'goal',
      },
    ])
    expect(carry.type).toEqual({
      variables: {
        'savings.balance': 'nextBalance',
        'savings.month': 'nextMonth',
      },
      kind: 'ChangeVariable',
    })
  })

  it('given a repeat loop in the old shape, with a range and a list of variables, when imported, then the file is refused', () => {
    const old = block('savings', {
      range: {
        id: 'month',
        unitLabel: 'mo',
        start: 'start',
        end: 'end',
        interval: 'step',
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
      nodes: [],
      outputs: [],
      kind: 'RepeatLoop',
    })

    expect(imported(fileOf(old))).toBe(false)
  })

  it("given a lambda, when exported, then it is a host block with its mock Wasm, code and the code's SHA-256, in that order", () => {
    const exported = JSON.parse(writeJson(savingsDefinition(), AlgorithmDefinition))

    const lambda = exported.nodes[0].type.nodes.find(
      (node: { name: string }) => node.name === 'interest',
    )

    expect(Object.keys(lambda.type)).toEqual([
      'expectedInputs',
      'mockWasm',
      'mockSource',
      'mockSourceSha256',
      'kind',
    ])
  })

  it("given a code block, when exported, then it is a Wasm block with its Wasm, code and the code's SHA-256, in that order", () => {
    const exported = JSON.parse(
      writeJson(
        {
          name: 'growth',
          nodes: [
            codeBlock('growth', []),
          ],
        },
        AlgorithmDefinition,
      ),
    )

    expect(Object.keys(exported.nodes[0].type)).toEqual([
      'expectedInputs',
      'calculateWasm',
      'calculateSource',
      'calculateSourceSha256',
      'kind',
    ])
  })

  it('given a lambda from before mock code, when imported, then it reads as having none', () => {
    const file = JSON.stringify({
      name: 'old',
      nodes: [
        {
          name: 'interest',
          type: {
            expectedInputs: [],
            mockWasm: '',
            kind: 'HostDynamicBlock',
          },
          input: [],
          uiPosX: 0,
          uiPosY: 0,
          minWidth: 0,
          minHeight: 0,
        },
      ],
    })

    const read = readJson(file, AlgorithmDefinition)

    expect(read.ok && read.value.nodes[0].type).toEqual({
      expectedInputs: [],
      mockWasm: '',
      mockSource: '',
      mockSourceSha256: '',
      kind: 'HostDynamicBlock',
    })
  })

  it('given a lambda whose code SHA-256 is not 64 hex digits, when imported, then the file is refused', () => {
    const file = JSON.stringify({
      name: 'bad',
      nodes: [
        {
          name: 'interest',
          type: {
            expectedInputs: [],
            mockWasm: '',
            mockSource: '',
            mockSourceSha256: 'not a hash',
            kind: 'HostDynamicBlock',
          },
          input: [],
          uiPosX: 0,
          uiPosY: 0,
          minWidth: 0,
          minHeight: 0,
        },
      ],
    })

    const read = readJson(file, AlgorithmDefinition)

    expect(read.ok).toBe(false)
  })

  it('given a file with or without its export time, when imported and exported again, then the time is kept as it was', () => {
    const stamped = JSON.stringify({
      name: 'savings-plan',
      generatedAt: '2027-01-01T20:20:08Z',
      nodes: [],
    })

    const read = readJson(stamped, AlgorithmDefinition)

    expect(read.ok && JSON.parse(writeJson(read.value, AlgorithmDefinition)).generatedAt).toBe(
      '2027-01-01T20:20:08Z',
    )
    expect(imported(fileOf())).toBe(true)
  })
})
