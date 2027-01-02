import { describe, expect, it } from 'vitest'
import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import { constant, lambda, savingsDefinition } from './__fixtures__/savingsDefinition'
import { loopNameProblem } from './loopNameProblem'
import { newBlock } from './newBlock'
import { renameBlock } from './renameBlock'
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
const named = (nodes: AlgorithmBlock[], name: string) => nodes.find((node) => node.name === name)
const ids = (block: AlgorithmBlock | undefined) => block?.input
const changesOf = (block: AlgorithmBlock | undefined) =>
  block?.type.kind === 'ChangeVariable' ? block.type.variables : undefined
const repeatLoop = (name: string, nodes: AlgorithmBlock[]): AlgorithmBlock => {
  const loop = newBlock('RepeatLoop', name, 0, 0)
  loopOf(loop).nodes.push(...nodes)
  return loop
}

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
      kind: 'HostDynamicBlock',
      expectedInputs: [],
      mockWasm: '',
      mockSource: '',
      mockSourceSha256: '',
    })
    const carry = named(savings.nodes, 'carry')
    expect(ids(carry)).toEqual([
      'leftover',
    ])
    expect(changesOf(carry)).toEqual({
      'savings.balance': 'leftover',
      'savings.month': 'nextMonth',
    })
    expect(savings.outputs).toEqual([
      {
        name: 'nextBalance',
        from: 'carry',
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
    expect(Object.keys(changesOf(named(fund.nodes, 'carry')) ?? {})).toEqual([
      'fund.balance',
      'fund.month',
    ])
    expect(fund.outputs[0].name).toBe('nextBalance')
  })

  it('given a block read from inside the loops beside it, when renamed, then those reads follow, except inside a loop with a block of that name', () => {
    const definition = savingsDefinition()
    const shadow = repeatLoop('shadow', [
      lambda('rate', []),
      lambda('uses', [
        'rate',
      ]),
    ])
    definition.nodes.push(lambda('rate', []), shadow)

    renameBlock(definition.nodes, [], 'rate', 'yearlyRate')

    const savings = loopOf(named(definition.nodes, 'savings'))
    expect(ids(named(savings.nodes, 'interest'))).toEqual([
      'savings.balance',
      'yearlyRate',
    ])
    expect(ids(named(loopOf(shadow).nodes, 'uses'))).toEqual([
      'rate',
    ])
  })

  it("given a loop, when renamed, then a bare read of its old name inside it stays: there the name means a block further out, as a loop's blocks can't read the loop", () => {
    const inner = repeatLoop('x', [
      lambda('uses', [
        'x',
        'x.v',
      ]),
    ])
    const nodes = [
      lambda('x', []),
      repeatLoop('outer', [
        inner,
      ]),
    ]

    renameBlock(
      nodes,
      [
        'outer',
      ],
      'x',
      'y',
    )

    expect(ids(named(loopOf(inner).nodes, 'uses'))).toEqual([
      'x',
      'y.v',
    ])
  })

  it("given a constant a search's range reads, when renamed, then the range reads the new name", () => {
    const search = newBlock('SearchLoop', 'pick', 0, 0)
    if (search.type.kind !== 'SearchLoop' || search.type.candidates.kind !== 'Ranged')
      throw new Error('a search over a range')
    const range = search.type.candidates
    range.start = 'pickFrom'
    range.end = 'pickTo'
    range.interval = 'pickEvery'
    const nodes = [
      search,
      constant('pickFrom', 1),
      constant('pickTo', 10),
      constant('pickEvery', 1),
    ]

    renameBlock(nodes, [], 'pickEvery', 'step')

    expect([
      range.start,
      range.end,
      range.interval,
    ]).toEqual([
      'pickFrom',
      'pickTo',
      'step',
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
  it("given a loop's output, when renamed, then what reads it outside follows: the loop around, and the loops beside from inside", () => {
    const definition = savingsDefinition()
    const savings = definition.nodes[0]
    const best: AlgorithmBlock = {
      ...newBlock('SearchLoop', 'best', 0, 0),
    }
    if (best.type.kind !== 'SearchLoop') throw new Error('fixture changed')
    const later = repeatLoop('later', [
      lambda('seen', [
        'savings.nextBalance',
      ]),
    ])
    best.type.nodes.push(savings, later)
    best.type.bestOutput = 'savings.nextBalance'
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

    expect(loopOf(savings).outputs[0].name).toBe('left')
    expect(best.type.bestOutput).toBe('savings.left')
    expect(ids(named(loopOf(later).nodes, 'seen'))).toEqual([
      'savings.left',
    ])
  })

  it("given stop rules on blocks inside and on the loop's variable, when those are renamed, then both sides of the rules follow", () => {
    const definition = savingsDefinition()
    const savings = loopOf(definition.nodes[0])
    savings.breakWhen.push({
      condition: 'AtMost',
      inputId: 'savings.balance',
      comparedTo: 'nextMonth',
    })
    const inside = [
      'savings',
    ]

    renameBlock(definition.nodes, inside, 'carry', 'commit')
    renameBlock(definition.nodes, inside, 'nextMonth', 'following')
    renameLoopVariable(definition.nodes, [], 'savings', 'balance', 'funds')

    expect(savings.breakWhen.map((rule) => `${rule.inputId} vs ${rule.comparedTo}`)).toEqual([
      'commit vs goal',
      'savings.funds vs following',
    ])
  })

  it("given a loop's variable, when renamed, then it keeps its place, and reads and changes of it inside follow, in loops nested inside too, but not where a block takes the loop's name", () => {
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

    expect(Object.keys(savings.variables)).toEqual([
      'funds',
      'month',
    ])
    expect(ids(named(savings.nodes, 'nextBalance'))?.[0]).toBe('savings.funds')
    expect(changesOf(named(savings.nodes, 'carry'))).toEqual({
      'savings.funds': 'nextBalance',
      'savings.month': 'nextMonth',
    })
    expect(ids(named(check.type.nodes, 'seen'))).toEqual([
      'savings.funds',
    ])
    expect(ids(named(shadow.type.nodes, 'other'))).toEqual([
      'savings.balance',
    ])
  })
})

describe("names for a loop's variables and outputs", () => {
  it("given a variable, when names are checked, then another variable's or a malformed name is refused, and an output's is free", () => {
    const loop = savingsDefinition().nodes[0]
    loopOf(loop).variables.tax = {
      kind: 'NumberValue',
      value: 0,
    }

    expect(loopNameProblem(loop, 'variable', 'owed', 'balance')).toBe('')
    expect(loopNameProblem(loop, 'variable', 'nextBalance', 'balance')).toBe('')
    expect(loopNameProblem(loop, 'variable', 'tax', 'balance')).toBe(
      'savings already has a variable named tax.',
    )
    expect(loopNameProblem(loop, 'variable', 'x.y', 'balance')).toBe(
      'A name is letters, digits and _, starting with a letter (64 at most).',
    )
  })

  it("given a search's output, when names are checked, then another output and winner are refused", () => {
    const search = newBlock('SearchLoop', 'pick', 0, 0)
    if (search.type.kind !== 'SearchLoop') throw new Error('a search loop')
    search.type.outputs.push(
      {
        name: 'best',
        from: 'score',
      },
      {
        name: 'second',
        from: 'score',
      },
    )

    expect(loopNameProblem(search, 'output', 'top', 'best')).toBe('')
    expect(loopNameProblem(search, 'output', 'second', 'best')).toBe(
      'pick already has an output named second.',
    )
    expect(loopNameProblem(search, 'output', 'winner', 'best')).toBe('"winner" is reserved.')
  })
})

describe('which names a rename can take', () => {
  it("given a name a search loop around provides to its blocks, when checked inside a loop in it, then it is refused: that block would take the search's slot over", () => {
    const pick = newBlock('SearchLoop', 'pick', 0, 0)
    if (pick.type.kind !== 'SearchLoop') throw new Error('a search loop')
    pick.type.candidates = {
      kind: 'Listed',
      candidates: [
        {
          id: '1',
          inputs: {
            fat: 'lowFat',
          },
        },
      ],
    }
    const inner = repeatLoop('inner', [
      lambda('seen', []),
    ])
    pick.type.nodes.push(inner)
    const definition = {
      name: 'test',
      nodes: [
        pick,
      ],
    }
    const path = [
      'pick',
      'inner',
    ]

    expect(
      renameProblem(
        'fat',
        'seen',
        loopOf(inner).nodes,
        scopeOf(definition, path),
        definition.nodes,
      ),
    ).toBe('fat is a value around the loop: a block of that name here would take over its reads.')
  })

  const definition = savingsDefinition()
  const inside = loopOf(named(definition.nodes, 'savings')).nodes
  const scope = scopeOf(definition, [
    'savings',
  ])
  const problem = (name: string) => renameProblem(name, 'interest', inside, scope, definition.nodes)

  it('given the same name or a free one, when checked, then there is no problem', () => {
    expect(problem('interest')).toBe('')
    expect(problem('discount')).toBe('')
  })

  it('given a taken, reserved or malformed name, when checked, then the library rule says why', () => {
    expect(problem('bonus')).toBe('A block here is already named bonus.')
    expect(problem('winner')).toBe('"winner" is reserved.')
    expect(problem('2fast')).toMatch(/^A name is letters/)
  })

  it('given a name a block on another canvas has, a constant too, when checked, then it is refused and says where that block is', () => {
    const nested = savingsDefinition()
    loopOf(nested.nodes[0]).nodes.push(
      repeatLoop('check', [
        lambda('seen', []),
      ]),
    )
    const renamingReport = (name: string) =>
      renameProblem(name, 'report', nested.nodes, scopeOf(nested, []), nested.nodes)

    expect(problem('report')).toBe('A block at the top level is already named report.')
    expect(renamingReport('goal')).toBe('A block inside savings is already named goal.')
    expect(renamingReport('seen')).toBe('A block inside savings › check is already named seen.')
  })

  it('given a name the canvas reads from the host, when checked, then it is refused', () => {
    expect(problem('rate')).toBe(
      'rate is passed in by the host: a block of that name would take over its reads.',
    )
  })
})
