import { describe, expect, it } from 'vitest'
import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import {
  changeVariable,
  constant,
  lambda,
  savingsDefinition,
  threshold,
} from './__fixtures__/savingsDefinition'
import { canvasBox } from './canvasBox'
import { CARD } from './cardGeometry'
import { compareWithNumber } from './compareWithNumber'
import { connectEdge } from './connectEdge'
import { type EdgeRow, edgeRowsOf } from './edgeRowsOf'
import { inputRowsOf } from './inputRowsOf'
import { newBlock } from './newBlock'
import { readsOf } from './readsOf'
import { scopeOf } from './scopeOf'
import { wiresOf } from './wiresOf'

// How the editor reads a definition's graph: rows, reads, scopes and pipes, by the library's rules.

const savingsLoop = () => {
  const savings = savingsDefinition().nodes[0].type
  if (savings.kind !== 'RepeatLoop') throw new Error('fixture changed')
  return savings
}
const innerNodes = () => savingsLoop().nodes
const insideSavings = () =>
  scopeOf(savingsDefinition(), [
    'savings',
  ])

describe('input rows', () => {
  it('given a threshold, when its rows are listed, then they are compared, if above, otherwise in order', () => {
    const rows = inputRowsOf(
      threshold('gate', [
        'a',
        'b',
        'c',
      ]),
    )

    expect(rows.map((row) => `${row.label}=${row.id}`)).toEqual([
      'compared=a',
      'if above=b',
      'otherwise=c',
    ])
  })

  it('given a table, when its rows are listed, then only input axes get a row', () => {
    const table = innerNodes().find((node) => node.name === 'fee')

    expect(inputRowsOf(table ?? lambda('missing', [])).map((row) => row.label)).toEqual([
      'months',
    ])
  })

  it('given a variable change, when its rows are listed, then the input it passes on comes first, then a row per variable it sets', () => {
    const rows = inputRowsOf(
      changeVariable('carry', 'nextBalance', {
        'savings.balance': 'nextBalance',
        'savings.month': '',
      }),
    )

    expect(rows.map((row) => `${row.label}=${row.id}`)).toEqual([
      'passes on=nextBalance',
      'savings.balance=nextBalance',
      'savings.month=',
    ])
  })
})

describe('scope', () => {
  it("given the canvas inside a repeat loop, when scoped, then it offers the blocks, what is around the loop, the loop's variables and run inputs", () => {
    const scope = insideSavings()

    expect(scope.blocks).toEqual([
      'interest',
      'bonus',
      'fee',
      'nextBalance',
      'nextMonth',
      'carry',
    ])
    expect(scope.constants).toEqual([
      'oneMonth',
      'goal',
    ])
    expect(scope.loopValues).toEqual([])
    expect(scope.around).toEqual([
      'report',
    ])
    expect(scope.variables).toEqual([
      'savings.balance',
      'savings.month',
    ])
    expect(scope.runInputs).toEqual([
      'highBonus',
      'lowBonus',
      'rate',
    ])
  })

  it("given a search loop inside the repeat loop, when its canvas is scoped, then around it are the repeat loop's blocks, then the top level's, not the loops on the way in nor constants", () => {
    const definition = savingsDefinition()
    const savings = definition.nodes[0].type
    if (savings.kind !== 'RepeatLoop') throw new Error('fixture changed')
    savings.nodes.push(newBlock('SearchLoop', 'pick', 0, 600))

    const scope = scopeOf(definition, [
      'savings',
      'pick',
    ])

    expect(scope.loopValues).toEqual([
      'candidate',
    ])
    expect(scope.around).toEqual([
      'interest',
      'bonus',
      'fee',
      'nextBalance',
      'nextMonth',
      'carry',
      'report',
    ])
  })

  it('given a block inside the loop named like a block around it, when scoped, then around leaves that name out: the block inside takes its reads', () => {
    const definition = savingsDefinition()
    const savings = definition.nodes[0].type
    if (savings.kind !== 'RepeatLoop') throw new Error('fixture changed')
    savings.nodes.push(lambda('report', []))

    expect(
      scopeOf(definition, [
        'savings',
      ]).around,
    ).toEqual([])
  })

  it('given a block around the loop named like what a block inside reads, when scoped, then that read is no run input', () => {
    const definition = savingsDefinition()
    definition.nodes.push(lambda('rate', []))

    expect(scopeOf(definition, []).runInputs).not.toContain('rate')
  })

  it('given the top level, when scoped, then a repeat loop offers its outputs as loop.output', () => {
    expect(scopeOf(savingsDefinition(), []).blocks).toEqual([
      'savings.nextBalance',
      'report',
    ])
  })

  it('given a block reading a loop value outside the loop, when scoped, then it counts as a run input', () => {
    const definition = savingsDefinition()
    definition.nodes.push(
      lambda('stray', [
        'candidate',
      ]),
    )

    expect(scopeOf(definition, []).runInputs).toContain('candidate')
  })
})

describe('pipes', () => {
  it('given blocks reading each other, when wired, then each read of a block is a pipe from its header dot to that row', () => {
    expect(wiresOf(innerNodes(), null)).toEqual([
      {
        from: 'interest',
        output: -1,
        to: 'bonus',
        row: 0,
      },
      {
        from: 'bonus',
        output: -1,
        to: 'nextBalance',
        row: 1,
      },
      {
        from: 'fee',
        output: -1,
        to: 'nextBalance',
        row: 2,
      },
      {
        from: 'nextBalance',
        output: -1,
        to: 'carry',
        row: 0,
      },
      {
        from: 'nextBalance',
        output: -1,
        to: 'carry',
        row: 1,
      },
      {
        from: 'nextMonth',
        output: -1,
        to: 'carry',
        row: 2,
      },
    ])
  })

  it('given a block reading a loop output, when wired, then the pipe leaves that output row of the loop', () => {
    expect(wiresOf(savingsDefinition().nodes, null)).toEqual([
      {
        from: 'savings',
        output: 0,
        to: 'report',
        row: 0,
      },
    ])
  })

  it("given a loop's canvas, when wired, then its stop rule and its output take pipes on the inner edge", () => {
    const toEdge = wiresOf(innerNodes(), savingsLoop()).filter((wire) => wire.to === '')

    expect(toEdge).toEqual([
      {
        from: 'carry',
        output: -1,
        to: '',
        row: 1,
      },
      {
        from: 'carry',
        output: -1,
        to: '',
        // Below the stop rules' variable picker, a row without a port.
        row: 5,
      },
    ])
  })

  it('given a listed search loop, when its reads are listed, then each candidate slot source counts', () => {
    const search: AlgorithmBlock = {
      ...lambda('best', []),
      type: {
        kind: 'SearchLoop',
        compareBy: 'HigherWins',
        bestOutput: 'score',
        candidates: {
          kind: 'Listed',
          candidates: [
            {
              id: '1',
              inputs: {
                fat: 'lowFat',
              },
            },
            {
              id: '2',
              inputs: {},
            },
          ],
        },
        nodes: [],
        outputs: [],
      },
    }

    expect(readsOf(search)).toEqual([
      'lowFat',
    ])
  })
})

describe('canvas size', () => {
  it('given a loop, when sized, then its input rows and its inner canvas stand side by side under the header, its output rows over the corner of the inner canvas', () => {
    const inner = canvasBox(innerNodes(), savingsDefinition().nodes[0])
    const top = canvasBox(savingsDefinition().nodes, null)

    expect(top.cards.savings).toEqual({
      width: CARD.loopInputs + inner.width + 2 * CARD.loopPadding,
      height: CARD.header + inner.height + 2 * CARD.loopPadding + CARD.footer,
    })
    expect(top.edge).toBeNull()
  })

  it("given a loop's canvas, when sized, then its inner edge starts past the furthest card", () => {
    const inner = canvasBox(innerNodes(), savingsDefinition().nodes[0])

    expect(inner.edge).toEqual({
      x: 840 + CARD.width + CARD.margin,
      // Half a margin below the loop's one output row, which stands over the inner canvas's padding.
      y: CARD.row - CARD.loopPadding + CARD.margin / 2,
      width: CARD.repeatEdge,
    })
    expect(inner.width).toBe(840 + CARD.width + CARD.margin + CARD.repeatEdge)
  })
})

describe('resized cards', () => {
  it('given a block resized past what it holds, when sized, then the card takes the size it was given', () => {
    const block = {
      ...lambda('inflation', []),
      minWidth: 400,
      minHeight: 300,
    }

    expect(
      canvasBox(
        [
          block,
        ],
        null,
      ).cards.inflation,
    ).toEqual({
      width: 400,
      height: 300,
    })
  })

  it('given a block resized smaller than what it holds, when sized, then the card still holds it all', () => {
    const block = {
      ...threshold('gate', [
        'a',
        'b',
        'c',
      ]),
      minWidth: 50,
      minHeight: 50,
    }

    expect(
      canvasBox(
        [
          block,
        ],
        null,
      ).cards.gate,
    ).toEqual({
      width: CARD.width,
      height: CARD.header + 3 * CARD.row + CARD.footer,
    })
  })

  it('given a loop resized past what it holds, when sized, then its inner canvas stretches to fill it and its inner edge stays right', () => {
    const savings = savingsDefinition().nodes[0]
    const fit = canvasBox(savingsDefinition().nodes, null).cards.savings
    const resized = {
      ...savings,
      minWidth: fit.width + 500,
      minHeight: fit.height + 300,
    }

    const card = canvasBox(
      [
        resized,
      ],
      null,
    ).cards.savings
    const inner = canvasBox(innerNodes(), resized)

    expect(card).toEqual({
      width: fit.width + 500,
      height: fit.height + 300,
    })
    expect(inner.edge?.x).toBe(inner.width - CARD.repeatEdge)
  })
})

const edgeRowText = (row: EdgeRow): string => {
  if (row.kind === 'port') return `${row.label} ← ${row.id}`
  return row.kind === 'heading' ? row.label : '(variable picker)'
}

describe('inner edge', () => {
  it('given a repeat loop with variables, when its edge rows are listed, then its stop rules with a variable picker under them, and its outputs follow', () => {
    expect(edgeRowsOf(savingsLoop()).map(edgeRowText)).toEqual([
      'Stop when, after a run',
      'stop rule 1 ← carry',
      'new stop rule ← ',
      '(variable picker)',
      'Outputs',
      'nextBalance ← carry',
      'new output ← ',
    ])
  })

  it('given a repeat loop without variables, when its edge rows are listed, then there is no variable picker', () => {
    const loop = {
      ...savingsLoop(),
      variables: {},
    }

    expect(edgeRowsOf(loop).map(edgeRowText)).not.toContain('(variable picker)')
  })

  it("given a search loop, when its canvas is sized, then its edge is narrower than a repeat loop's: it holds only labels and pipes", () => {
    const search = newBlock('SearchLoop', 'pick', 0, 0)

    const inner = canvasBox([], search)

    expect(inner.edge?.width).toBe(CARD.searchEdge)
    expect(CARD.searchEdge).toBeLessThan(CARD.repeatEdge)
  })

  it('given a block dropped on the best-output port of a search loop, when connected, then the search keeps the candidate where it is best', () => {
    const search = newBlock('SearchLoop', 'pick', 0, 0).type

    connectEdge(
      search,
      {
        kind: 'bestOutput',
      },
      'yield',
      insideSavings(),
      savingsDefinition().nodes,
    )

    expect(search.kind === 'SearchLoop' && search.bestOutput).toBe('yield')
  })

  it('given a block, then a variable, dropped on the new-stop-rule port, when connected, then each makes a rule starting as more than a new constant 0; disconnecting one removes it', () => {
    const loop = {
      ...savingsLoop(),
      breakWhen: [],
    }
    const newRule = {
      kind: 'newStopRule' as const,
    }

    connectEdge(loop, newRule, 'nextBalance', insideSavings(), savingsDefinition().nodes)
    connectEdge(loop, newRule, 'savings.balance', insideSavings(), savingsDefinition().nodes)
    connectEdge(
      loop,
      {
        kind: 'stopRule',
        index: 0,
      },
      '',
      insideSavings(),
      savingsDefinition().nodes,
    )

    expect(loop.breakWhen).toEqual([
      {
        condition: 'MoreThan',
        inputId: 'savings.balance',
        comparedTo: 'constant2',
      },
    ])
    expect(loop.nodes.find((node) => node.name === 'constant2')?.type).toEqual({
      kind: 'Constant',
      value: 0,
      unitLabel: '',
    })
  })

  it('given a rule comparing with a constant, when a number is typed, then the constant takes it', () => {
    const loop = savingsLoop()

    compareWithNumber(
      loop.nodes,
      loop.breakWhen[0],
      5000,
      insideSavings(),
      savingsDefinition().nodes,
    )

    expect(loop.breakWhen[0].comparedTo).toBe('goal')
    expect(loop.nodes.find((node) => node.name === 'goal')?.type).toMatchObject({
      value: 5000,
    })
  })

  it('given a constant of the next free name on another canvas, when a rule gets a new constant, then the constant takes the number after it', () => {
    const definition = savingsDefinition()
    definition.nodes.push(constant('constant1', 3))
    const savings = definition.nodes[0].type
    if (savings.kind !== 'RepeatLoop') throw new Error('fixture changed')
    savings.breakWhen[0].comparedTo = 'nextMonth'

    compareWithNumber(
      savings.nodes,
      savings.breakWhen[0],
      12,
      scopeOf(definition, [
        'savings',
      ]),
      definition.nodes,
    )

    expect(savings.breakWhen[0].comparedTo).toBe('constant2')
  })

  it('given a rule comparing with a block, when a number is typed, then it compares with a new constant of that number instead', () => {
    const loop = savingsLoop()
    loop.breakWhen[0].comparedTo = 'nextMonth'

    compareWithNumber(loop.nodes, loop.breakWhen[0], 12, insideSavings(), savingsDefinition().nodes)

    expect(loop.breakWhen[0].comparedTo).toBe('constant1')
    expect(loop.nodes.find((node) => node.name === 'constant1')?.type).toMatchObject({
      kind: 'Constant',
      value: 12,
    })
    expect(loop.nodes.find((node) => node.name === 'nextMonth')?.type.kind).toBe('Sum')
  })

  it('given a block dropped on the new-output port twice, when connected, then it is one output', () => {
    const loop = savingsLoop()
    const newOutput = {
      kind: 'newOutput' as const,
    }

    connectEdge(loop, newOutput, 'bonus', insideSavings(), savingsDefinition().nodes)
    connectEdge(loop, newOutput, 'bonus', insideSavings(), savingsDefinition().nodes)

    expect(loop.outputs.map((output) => `${output.name}=${output.from}`)).toEqual([
      'nextBalance=carry',
      'bonus=bonus',
    ])
  })

  it('given a loop output inside dropped on the new-output port, when connected, then the output is named after it, numbered when taken', () => {
    const loop = savingsLoop()
    const newOutput = {
      kind: 'newOutput' as const,
    }

    connectEdge(loop, newOutput, 'check.nextBalance', insideSavings(), savingsDefinition().nodes)

    expect(loop.outputs.at(-1)).toEqual({
      name: 'nextBalance2',
      from: 'check.nextBalance',
    })
  })

  it('given an output, when disconnected, then it is removed', () => {
    const loop = savingsLoop()

    connectEdge(
      loop,
      {
        kind: 'output',
        index: 0,
      },
      '',
      insideSavings(),
      savingsDefinition().nodes,
    )

    expect(loop.outputs).toEqual([])
  })
})
