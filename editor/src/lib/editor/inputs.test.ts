import { describe, expect, it } from 'vitest'
import { lambda, savingsDefinition } from './__fixtures__/savingsDefinition'
import { inputEntriesOf } from './inputEntriesOf'
import { inputNameProblem } from './inputNameProblem'
import { inputReaders } from './inputReaders'
import { loopVariablesOf } from './loopVariablesOf'
import { newBlock } from './newBlock'
import { scopeOf } from './scopeOf'

// What the run call brings: which blocks read each input, adding new ones, and the list's lines.

describe('who reads what the run brings', () => {
  it("given blocks inside a loop, when read, then host inputs and the loop's variables list their readers by block key", () => {
    const readers = inputReaders(savingsDefinition().nodes)

    expect(readers.get('rate')).toEqual([
      'savings/interest',
    ])
    expect(readers.get('savings.balance')).toEqual([
      'savings/interest',
      'savings/nextBalance',
    ])
    expect(readers.get('savings.month')).toEqual([
      'savings/fee',
      'savings/nextMonth',
    ])
    expect(readers.get('highBonus')).toEqual([
      'savings/bonus',
    ])
    expect(readers.has('savings.nextBalance')).toBe(false)
  })

  it("given a loop value, when read inside the loop and outside it, then only the outside read is the host's", () => {
    const definition = savingsDefinition()
    const pick = newBlock('SearchLoop', 'pick', 0, 0)
    if (pick.type.kind !== 'SearchLoop') throw new Error('a search loop')
    pick.type.nodes.push(
      lambda('tried', [
        'candidate',
      ]),
    )
    definition.nodes.push(
      pick,
      lambda('day', [
        'candidate',
      ]),
    )

    expect(inputReaders(definition.nodes).get('candidate')).toEqual([
      'day',
    ])
  })

  it('given a block around the loop, when read inside by name, then that read is no host input', () => {
    const definition = savingsDefinition()
    definition.nodes.push(lambda('rate', []))

    expect(inputReaders(definition.nodes).has('rate')).toBe(false)
  })

  it("given a block taking a loop's name inside the loop, when read, then a dotted read there is that block's output, not the loop's variable", () => {
    const definition = savingsDefinition()
    const savings = definition.nodes[0].type
    if (savings.kind !== 'RepeatLoop') throw new Error('fixture changed')
    savings.nodes.push(newBlock('RepeatLoop', 'savings', 0, 0))
    savings.nodes.push(
      lambda('mixed', [
        'savings.balance',
      ]),
    )

    expect(inputReaders(definition.nodes).get('savings.balance') ?? []).not.toContain(
      'savings/mixed',
    )
  })

  it('given loops inside loops, when their variables are listed, then every one is there once, sorted', () => {
    const definition = savingsDefinition()
    const savings = definition.nodes[0].type
    const check = newBlock('RepeatLoop', 'check', 0, 0)
    if (savings.kind !== 'RepeatLoop' || check.type.kind !== 'RepeatLoop')
      throw new Error('fixture changed')
    check.type.variables.seen = {
      kind: 'NumberValue',
      value: 0,
    }
    savings.nodes.push(check)

    expect(loopVariablesOf(definition.nodes)).toEqual([
      'check.seen',
      'savings.balance',
      'savings.month',
    ])
  })

  it('given host inputs added in the editor, when scoped, then they are offered with the read ones', () => {
    const scope = scopeOf(
      savingsDefinition(),
      [
        'savings',
      ],
      [
        'fatPercent',
      ],
    )

    expect(scope.runInputs).toContain('fatPercent')
    expect(scope.variables).toEqual([
      'savings.balance',
      'savings.month',
    ])
  })
})

describe('adding a host input', () => {
  const definition = savingsDefinition()
  const scope = scopeOf(definition, [])
  const problem = (name: string) => inputNameProblem(name, definition.nodes, scope)

  it('given a new name, when checked, then it can be added', () => {
    expect(problem('fatPercent')).toBe('')
  })

  it('given a host input already listed, when checked, then it is refused', () => {
    expect(problem('rate')).toBe('rate is already listed.')
  })

  it('given the name of a block anywhere, a constant too, when checked, then it is refused', () => {
    const taken = 'is a block or a loop value: blocks in its reach would read that instead.'
    expect(problem('interest')).toBe(`interest ${taken}`)
    expect(problem('goal')).toBe(`goal ${taken}`)
  })

  it('given a malformed or reserved name, when checked, then the naming rule says why', () => {
    expect(problem('2fast')).toMatch(/^A name is letters/)
    expect(problem('winner')).toBe('"winner" is reserved.')
  })
})

describe('the inputs list', () => {
  it('given readers, when listed, then each line counts the blocks that read it, none for one nothing reads', () => {
    const readers = new Map([
      [
        'rate',
        [
          'savings/interest',
          'day',
        ],
      ],
    ])

    expect(
      inputEntriesOf(
        [
          'rate',
          'fatPercent',
        ],
        readers,
      ),
    ).toEqual([
      {
        id: 'rate',
        readers: 2,
      },
      {
        id: 'fatPercent',
        readers: 0,
      },
    ])
  })
})
