import { describe, expect, it } from 'vitest'
import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import { lambda, savingsDefinition } from './__fixtures__/savingsDefinition'
import { loopNameProblem } from './loopNameProblem'
import { newBlock } from './newBlock'
import { renameBlock } from './renameBlock'
import { renameLoopInput } from './renameLoopInput'
import { renameLoopOutput } from './renameLoopOutput'
import { renameLoopVariable } from './renameLoopVariable'
import { renameProblem } from './renameProblem'
import { scopeOf } from './scopeOf'

// Renaming a block, a loop's output or a loop's variable: every read of it follows, by the
// library's scoping, and nothing else changes.

const loopOf = (
  block: AlgorithmBlock | undefined,
): Extract<
  BlockKind,
  {
    kind: 'RepeatLoop'
  }
> => {
  if (block?.type.kind !== 'RepeatLoop') throw new Error('fixture changed')
  return block.type
}
const named = (nodes: AlgorithmBlock[], name: string) => nodes.find((node) => node.name.id === name)
const ids = (block: AlgorithmBlock | undefined) => block?.input.map((input) => input.id)

describe('renaming a block', () => {
  it('given a block read beside it and by its loop, when renamed, then those reads follow and the output keeps its name', () => {
    const definition = savingsDefinition()

    renameBlock(
      definition.nodes,
      [
        'savings',
      ],
      'nextBalance',
      'leftover',
    )

    const savings = loopOf(named(definition.nodes, 'savings'))
    const renamed = named(savings.nodes, 'leftover')
    expect(renamed?.type).toEqual({
      kind: 'Lambda',
      lambdaId: {
        id: 'leftover',
      },
    })
    expect(savings.variables[0].update.id).toBe('leftover')
    expect(savings.outputs).toEqual([
      {
        name: {
          id: 'nextBalance',
        },
        from: {
          id: 'leftover',
        },
      },
    ])
    expect(ids(named(definition.nodes, 'report'))).toEqual([
      'savings.nextBalance',
    ])
    expect(ids(renamed)).toEqual([
      'savings.balance',
      'bonus',
      'fee',
    ])
  })

  it('given a loop, when renamed, then reads of its outputs outside and of its variables inside follow', () => {
    const definition = savingsDefinition()

    renameBlock(definition.nodes, [], 'savings', 'fund')

    const fund = loopOf(named(definition.nodes, 'fund'))
    expect(ids(named(definition.nodes, 'report'))).toEqual([
      'fund.nextBalance',
    ])
    expect(ids(named(fund.nodes, 'nextBalance'))?.[0]).toBe('fund.balance')
    expect(fund.outputs[0].name.id).toBe('nextBalance')
  })

  it("given a constant a loop's range reads, when renamed, then the range reads the new name", () => {
    const definition = savingsDefinition()

    renameBlock(definition.nodes, [], 'savingsStep', 'stepMonths')

    const range = loopOf(definition.nodes[0]).range
    expect([
      range.start.id,
      range.end.id,
      range.interval.id,
    ]).toEqual([
      'savingsStart',
      'savingsEnd',
      'stepMonths',
    ])
  })

  it('given reads that only look like the name, when the block is renamed, then they stay', () => {
    const definition = savingsDefinition()
    const savings = loopOf(named(definition.nodes, 'savings'))
    savings.nodes.push(
      lambda('inflation', [
        'interestError',
        'savings.interest',
        'interest',
      ]),
    )

    renameBlock(
      definition.nodes,
      [
        'savings',
      ],
      'interest',
      'discount',
    )

    expect(ids(named(savings.nodes, 'inflation'))).toEqual([
      'interestError',
      'savings.interest',
      'discount',
    ])
    expect(ids(named(savings.nodes, 'bonus'))?.[0]).toBe('discount')
  })

  it('given a path that leads nowhere, when renamed, then nothing changes', () => {
    const definition = savingsDefinition()
    const before = JSON.stringify(definition)

    renameBlock(
      definition.nodes,
      [
        'nowhere',
      ],
      'interest',
      'discount',
    )

    expect(JSON.stringify(definition)).toBe(before)
  })
})

describe('renaming an output or a variable', () => {
  it("given a loop's output, when renamed, then what reads it outside follows, and so does the loop around", () => {
    const definition = savingsDefinition()
    const savings = definition.nodes[0]
    const best: AlgorithmBlock = {
      ...newBlock('SearchLoop', 'best', 0, 0),
    }
    if (best.type.kind !== 'SearchLoop') throw new Error('fixture changed')
    best.type.nodes.push(savings)
    best.type.score = {
      id: 'savings.nextBalance',
    }
    const nodes = [
      best,
    ]

    renameLoopOutput(
      nodes,
      [
        'best',
      ],
      'savings',
      'nextBalance',
      'left',
    )

    expect(loopOf(savings).outputs[0].name.id).toBe('left')
    expect(best.type.score.id).toBe('savings.left')
  })

  it("given stop rules on a block inside and on the loop's variable, when those are renamed, then the rules follow", () => {
    const definition = savingsDefinition()
    const savings = loopOf(definition.nodes[0])
    savings.breakWhen.push(
      {
        condition: 'AT_MOST',
        inputId: {
          id: 'nextBalance',
        },
        value: 0,
      },
      {
        condition: 'AT_MOST',
        inputId: {
          id: 'savings.balance',
        },
        value: 0,
      },
    )

    renameBlock(
      definition.nodes,
      [
        'savings',
      ],
      'nextBalance',
      'leftover',
    )
    renameLoopVariable(definition.nodes, [], 'savings', 'balance', 'funds')

    expect(savings.breakWhen.map((rule) => rule.inputId.id)).toEqual([
      'leftover',
      'savings.funds',
    ])
  })

  it("given a loop's variable, when renamed, then reads inside follow, in loops nested inside too, but not where a block takes the loop's name", () => {
    const definition = savingsDefinition()
    const savings = loopOf(definition.nodes[0])
    const check = newBlock('RepeatLoop', 'check', 0, 0)
    const shadow = newBlock('RepeatLoop', 'shadow', 0, 0)
    if (check.type.kind !== 'RepeatLoop' || shadow.type.kind !== 'RepeatLoop')
      throw new Error('fixture changed')
    check.type.nodes.push(
      lambda('seen', [
        'savings.balance',
      ]),
    )
    shadow.type.nodes.push(
      lambda('savings', []),
      lambda('other', [
        'savings.balance',
      ]),
    )
    savings.nodes.push(check, shadow)

    renameLoopVariable(definition.nodes, [], 'savings', 'balance', 'funds')

    expect(savings.variables[0].name.id).toBe('funds')
    expect(ids(named(savings.nodes, 'nextBalance'))?.[0]).toBe('savings.funds')
    expect(ids(named(check.type.nodes, 'seen'))).toEqual([
      'savings.funds',
    ])
    expect(ids(named(shadow.type.nodes, 'other'))).toEqual([
      'savings.balance',
    ])
  })
})

describe('renaming a loop input', () => {
  // savings takes rate from the host's rateValue; interest, inside, reads it.
  const withInput = () => {
    const definition = savingsDefinition()
    loopOf(definition.nodes[0]).inputs.push({
      id: {
        id: 'rate',
      },
      unitLabel: '%',
      source: {
        id: 'rateValue',
      },
    })
    return definition
  }

  it('given a loop input read inside, when renamed, then what reads it inside follows and what it reads stays', () => {
    const definition = withInput()

    renameLoopInput(definition.nodes, [], 'savings', 'rate', 'targetRate')

    const loop = loopOf(definition.nodes[0])
    expect(loop.inputs[0]).toEqual({
      id: {
        id: 'targetRate',
      },
      unitLabel: '%',
      source: {
        id: 'rateValue',
      },
    })
    expect(ids(named(loop.nodes, 'interest'))).toEqual([
      'savings.balance',
      'targetRate',
    ])
  })

  it('given names for a loop input, when checked, then a block inside, another loop value or a malformed name is refused', () => {
    const loop = withInput().nodes[0]

    expect(loopNameProblem(loop, 'input', 'rate', 'rate')).toBe('')
    expect(loopNameProblem(loop, 'input', 'targetRate', 'rate')).toBe('')
    expect(loopNameProblem(loop, 'input', 'interest', 'rate')).toBe(
      'A block here is already named interest.',
    )
    expect(loopNameProblem(loop, 'input', 'month', 'rate')).toBe(
      'savings already provides a value named month.',
    )
    expect(loopNameProblem(loop, 'input', '9lives', 'rate')).toBe(
      'A name is letters, digits and _, starting with a letter (64 at most).',
    )
  })
})

describe("names for a loop's variables and outputs", () => {
  it("given a variable, when names are checked, then another variable's or a malformed name is refused, and an output's is free", () => {
    const loop = savingsDefinition().nodes[0]
    loopOf(loop).variables.push({
      name: {
        id: 'tax',
      },
      start: {
        id: 'startRate',
      },
      update: {
        id: 'interest',
      },
    })

    expect(loopNameProblem(loop, 'variable', 'owed', 'balance')).toBe('')
    expect(loopNameProblem(loop, 'variable', 'nextBalance', 'balance')).toBe('')
    expect(loopNameProblem(loop, 'variable', 'tax', 'balance')).toBe(
      'savings already has a variable named tax.',
    )
    expect(loopNameProblem(loop, 'variable', 'x.y', 'balance')).toBe(
      'A name is letters, digits and _, starting with a letter (64 at most).',
    )
  })

  it("given a search's output, when names are checked, then another output, the range value and winner are refused", () => {
    const search = newBlock('SearchLoop', 'pick', 0, 0)
    if (search.type.kind !== 'SearchLoop') throw new Error('a search loop')
    search.type.outputs.push(
      {
        name: {
          id: 'best',
        },
        from: {
          id: 'score',
        },
      },
      {
        name: {
          id: 'second',
        },
        from: {
          id: 'score',
        },
      },
    )

    expect(loopNameProblem(search, 'output', 'top', 'best')).toBe('')
    expect(loopNameProblem(search, 'output', 'second', 'best')).toBe(
      'pick already has an output or value named second.',
    )
    expect(loopNameProblem(search, 'output', 'value', 'best')).toBe(
      'pick already has an output or value named value.',
    )
    expect(loopNameProblem(search, 'output', 'winner', 'best')).toBe('"winner" is reserved.')
  })
})

describe('which names a rename can take', () => {
  const definition = savingsDefinition()
  const inside = loopOf(named(definition.nodes, 'savings')).nodes
  const scope = scopeOf(definition, [
    'savings',
  ])
  const problem = (name: string) => renameProblem(name, 'interest', inside, scope)

  it('given the same name or a free one, when checked, then there is no problem', () => {
    expect(problem('interest')).toBe('')
    expect(problem('discount')).toBe('')
  })

  it('given a taken, reserved or malformed name, when checked, then the library rule says why', () => {
    expect(problem('bonus')).toBe('A block here is already named bonus.')
    expect(problem('winner')).toBe('"winner" is reserved.')
    expect(problem('2fast')).toMatch(/^A name is letters/)
  })

  it('given a name the canvas reads as a loop value or a host input, when checked, then it is refused', () => {
    expect(problem('month')).toBe('month is a value of the loop here.')
    expect(problem('rate')).toBe(
      'rate is passed in by the host: a block of that name would take over its reads.',
    )
  })
})
