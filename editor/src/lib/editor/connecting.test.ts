import { describe, expect, it } from 'vitest'
import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import {
  lambda,
  product,
  quotient,
  savingsDefinition,
  sum,
  threshold,
} from './__fixtures__/savingsDefinition'
import { connectInput } from './connectInput'
import { inputRowsOf } from './inputRowsOf'
import { newBlock } from './newBlock'
import { readsOf } from './readsOf'
import { scopeOf } from './scopeOf'

// Input rows and connecting them: the spare row adds an input, and disconnecting keeps only
// connected inputs where their count is free.

const savings = (): AlgorithmBlock => savingsDefinition().nodes[0]
const loopOf = (block: AlgorithmBlock) => {
  if (block.type.kind !== 'RepeatLoop') throw new Error('fixture changed')
  return block.type
}
const spare = {
  kind: 'spare',
} as const

describe('input rows', () => {
  it('given a lambda, when its rows are listed, then a spare row follows its inputs and reads nothing', () => {
    const block = lambda('inflation', [
      'interest',
    ])

    expect(inputRowsOf(block).map((row) => `${row.label}=${row.id}:${row.place.kind}`)).toEqual([
      'in 1=interest:input',
      'in 2=:spare',
    ])
    expect(readsOf(block)).toEqual([
      'interest',
    ])
  })

  it("given a repeat loop, when its rows are listed, then its range's parts come first, then each variable's start, the loop inputs and a spare row", () => {
    expect(inputRowsOf(savings()).map((row) => `${row.label}=${row.id}:${row.place.kind}`)).toEqual(
      [
        'month from=savingsStart:range',
        'month to=savingsEnd:range',
        'month every=savingsStep:range',
        'balance start=deposit:variableStart',
        'new input=:spare',
      ],
    )
  })

  it("given a range's part, when disconnected and then connected, then it keeps its place and reads the new source", () => {
    const block = savings()
    const end = {
      kind: 'range',
      part: 'end',
    } as const

    connectInput(block, end, '')
    const disconnected = inputRowsOf(block)[1].id
    connectInput(block, end, 'windowEnd')

    expect(disconnected).toBe('')
    expect(inputRowsOf(block)[1]).toEqual({
      label: 'month to',
      id: 'windowEnd',
      place: end,
    })
  })

  it("given a variable's start, when disconnected, then the variable stays, waiting for a start", () => {
    const block = savings()

    connectInput(
      block,
      {
        kind: 'variableStart',
        index: 0,
      },
      '',
    )

    expect(loopOf(block).variables[0].start.id).toBe('')
  })
})

describe('connecting an input', () => {
  it('given a lambda, when its spare row is connected, then it has one more input and still a spare row', () => {
    const block = lambda('inflation', [
      'interest',
    ])

    connectInput(block, spare, 'bonus')

    expect(block.input.map((input) => input.id)).toEqual([
      'interest',
      'bonus',
    ])
    expect(inputRowsOf(block).at(-1)?.label).toBe('in 3')
  })

  it('given a lambda, when a middle input is disconnected, then it goes and the ones after move up', () => {
    const block = lambda('inflation', [
      'a',
      'b',
      'c',
    ])

    connectInput(
      block,
      {
        kind: 'input',
        index: 1,
      },
      '',
    )

    expect(block.input.map((input) => input.id)).toEqual([
      'a',
      'c',
    ])
  })

  it.each([
    [
      'sum',
      sum,
    ],
    [
      'product',
      product,
    ],
  ])('given a %s, when its spare row is connected and then its first input disconnected, then it adds that input and the first one goes', (_, build) => {
    const block = build('total', [
      'a',
      'b',
    ])

    connectInput(
      block,
      {
        kind: 'spare',
      },
      'c',
    )
    connectInput(
      block,
      {
        kind: 'input',
        index: 0,
      },
      '',
    )

    expect(inputRowsOf(block).map((row) => `${row.label}=${row.id}`)).toEqual([
      'in 1=b',
      'in 2=c',
      'in 3=',
    ])
  })

  it('given a division, when its dividend and then its first divisor are disconnected, then the dividend keeps its place and the divisor goes', () => {
    const share = quotient('share', [
      'months',
      'distance',
      'installments',
    ])

    connectInput(
      share,
      {
        kind: 'input',
        index: 0,
      },
      '',
    )
    connectInput(
      share,
      {
        kind: 'input',
        index: 1,
      },
      '',
    )

    expect(inputRowsOf(share).map((row) => `${row.label}=${row.id}`)).toEqual([
      'dividend=',
      'divisor 1=installments',
      'divisor 2=',
    ])
  })

  it("given a new division, when its spare row is connected, then that is its first divisor and the dividend's place stays free", () => {
    const share = newBlock('Divide', 'share', 0, 0)

    connectInput(
      share,
      {
        kind: 'spare',
      },
      'distance',
    )

    expect(inputRowsOf(share).map((row) => `${row.label}=${row.id}`)).toEqual([
      'dividend=',
      'divisor 1=distance',
      'divisor 2=',
    ])
  })

  it("given a division whose dividend's place isn't stored, when its spare row is connected, then it is still a divisor", () => {
    const share = quotient('share', [])

    connectInput(
      share,
      {
        kind: 'spare',
      },
      'distance',
    )

    expect(share.input).toEqual([
      {
        id: '',
      },
      {
        id: 'distance',
      },
    ])
  })

  it('given a threshold, when an input is disconnected, then it keeps its place', () => {
    const block = threshold('gate', [
      'a',
      'b',
      'c',
    ])

    connectInput(
      block,
      {
        kind: 'input',
        index: 0,
      },
      '',
    )

    expect(block.input.map((input) => input.id)).toEqual([
      '',
      'b',
      'c',
    ])
  })

  it('given the spare row, when disconnected, then nothing is added', () => {
    const block = lambda('inflation', [])

    connectInput(block, spare, '')

    expect(block.input).toEqual([])
  })

  it("given a loop's spare row, when connected, then a loop input named after its source is added, numbered when the name is taken inside", () => {
    const block = savings()

    connectInput(block, spare, 'other.tax')
    connectInput(block, spare, 'other.interest')
    connectInput(block, spare, 'month')

    expect(loopOf(block).inputs).toEqual([
      {
        id: {
          id: 'tax',
        },
        unitLabel: '',
        source: {
          id: 'other.tax',
        },
      },
      {
        id: {
          id: 'interest2',
        },
        unitLabel: '',
        source: {
          id: 'other.interest',
        },
      },
      {
        id: {
          id: 'month2',
        },
        unitLabel: '',
        source: {
          id: 'month',
        },
      },
    ])
  })

  it('given a loop input, when disconnected, then it goes, and a block inside reading its name reads it from the host again', () => {
    const definition = savingsDefinition()
    const block = definition.nodes[0]
    const loop = loopOf(block)
    connectInput(block, spare, 'rate')

    connectInput(
      block,
      {
        kind: 'loopInput',
        index: 0,
      },
      '',
    )

    expect(loop.inputs).toEqual([])
    expect(scopeOf(definition, []).runInputs).toContain('rate')
  })
})
