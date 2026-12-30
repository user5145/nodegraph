import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { savingsDefinition } from '$lib/editor/__fixtures__/savingsDefinition'
import { AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import { readJson } from '$lib/readJson'
import { writeJson } from '$lib/writeJson'

const id = (value: string) => ({
  id: value,
})

const block = (name: string, type: object) => ({
  name: id(name),
  type,
  input: [],
  uiPosX: 0,
  uiPosY: 0,
  minWidth: 0,
  minHeight: 0,
})

const repeatLoop = (nodes: object[]) =>
  block('savings', {
    range: {
      id: id('month'),
      unitLabel: 'mo',
      start: id('start'),
      end: id('end'),
      interval: id('step'),
    },
    inputs: [],
    variables: [],
    breakWhen: [],
    nodes,
    outputs: [],
    kind: 'RepeatLoop',
  })

const table = (inputId: object | null | undefined) =>
  block('interest', {
    axes: [
      {
        nameId: id('balance'),
        inputId,
        clampMaxValue: null,
        clampMinValue: 0,
        unitLabel: 'EUR',
      },
    ],
    outputAxis: id('rate'),
    points: [],
    interpolation: 'LINEAR',
    outOfRange: 'CLAMP',
    kind: 'Axes',
  })

const fileOf = (...nodes: object[]) =>
  JSON.stringify({
    name: 'savings-plan',
    version: '1',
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
    expect(imported(fileOf(table(id('balance'))))).toBe(true)
    expect(imported(fileOf(table(null)))).toBe(true)
    expect(imported(fileOf(table(undefined)))).toBe(false)
  })
})
