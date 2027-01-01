import { describe, expect, it } from 'vitest'
import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import {
  changeVariable,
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

// Input rows and connecting them: the spare row adds an input, and disconnecting keeps only
// connected inputs where their count is free.

const savings = (): AlgorithmBlock => savingsDefinition().nodes[0]
const changesOf = (block: AlgorithmBlock) => {
  if (block.type.kind !== 'ChangeVariable') throw new Error('not a variable change')
  return block.type.variables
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

  it('given a repeat loop, when its rows are listed, then it has none: its blocks read what they need around it by name', () => {
    expect(inputRowsOf(savings())).toEqual([])
  })

  it("given a search loop over a range, when its rows are listed, then they are the range's start, end and interval", () => {
    const rows = inputRowsOf(newBlock('SearchLoop', 'pick', 0, 0))

    expect(rows.map((row) => `${row.label}=${row.id}:${row.place.kind}`)).toEqual([
      'candidate from=:range',
      'candidate to=:range',
      'candidate every=:range',
    ])
  })

  it("given a range's part, when disconnected and then connected, then it keeps its place and reads the new source", () => {
    const block = newBlock('SearchLoop', 'pick', 0, 0)
    const end = {
      kind: 'range',
      part: 'end',
    } as const
    connectInput(block, end, 'lastYear')

    connectInput(block, end, '')
    const disconnected = inputRowsOf(block)[1].id
    connectInput(block, end, 'windowEnd')

    expect(disconnected).toBe('')
    expect(inputRowsOf(block)[1]).toEqual({
      label: 'candidate to',
      id: 'windowEnd',
      place: end,
    })
  })
})

describe('connecting an input', () => {
  it('given a lambda, when its spare row is connected, then it has one more input and still a spare row', () => {
    const block = lambda('inflation', [
      'interest',
    ])

    connectInput(block, spare, 'bonus')

    expect(block.input).toEqual([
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

    expect(block.input).toEqual([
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
      '',
      'distance',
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

    expect(block.input).toEqual([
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

  it('given a variable change, when the row of a variable it sets is connected, then the variable takes that source; disconnected, the change no longer sets it', () => {
    const block = changeVariable('carry', 'nextBalance', {
      'savings.balance': '',
      'savings.month': 'nextMonth',
    })

    connectInput(
      block,
      {
        kind: 'change',
        variable: 'savings.balance',
      },
      'nextBalance',
    )
    connectInput(
      block,
      {
        kind: 'change',
        variable: 'savings.month',
      },
      '',
    )

    expect(changesOf(block)).toEqual({
      'savings.balance': 'nextBalance',
    })
  })

  it('given the input a variable change passes on, when disconnected, then its place stays, waiting for a source', () => {
    const block = changeVariable('carry', 'nextBalance', {})

    connectInput(
      block,
      {
        kind: 'input',
        index: 0,
      },
      '',
    )

    expect(block.input).toEqual([
      '',
    ])
  })
})
