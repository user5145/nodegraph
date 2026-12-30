import { describe, expect, it } from 'vitest'
import { lambda, savingsDefinition, threshold } from './__fixtures__/savingsDefinition'
import { canvasBox } from './canvasBox'
import { CARD } from './cardGeometry'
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
    const table = innerNodes().find((node) => node.name.id === 'fee')

    expect(inputRowsOf(table ?? lambda('missing', [])).map((row) => row.label)).toEqual([
      'months',
    ])
  })
})

describe('scope', () => {
  it("given the canvas inside a repeat loop, when scoped, then it offers the blocks, the loop value, the loop's variables and run inputs", () => {
    const scope = scopeOf(savingsDefinition(), [
      'savings',
    ])

    expect(scope.blocks).toEqual([
      'interest',
      'bonus',
      'fee',
      'nextBalance',
    ])
    expect(scope.loopValues).toEqual([
      'month',
    ])
    expect(scope.variables).toEqual([
      'savings.balance',
    ])
    expect(scope.runInputs).toEqual([
      'deposit',
      'highBonus',
      'lowBonus',
      'rate',
    ])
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
        'month',
      ]),
    )

    expect(scopeOf(definition, []).runInputs).toContain('month')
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

  it("given a loop's canvas, when wired, then its variable's update and its output take pipes on the inner edge", () => {
    const toEdge = wiresOf(innerNodes(), savingsLoop()).filter((wire) => wire.to === '')

    expect(toEdge).toEqual([
      {
        from: 'nextBalance',
        output: -1,
        to: '',
        row: 1,
      },
      {
        from: 'nextBalance',
        output: -1,
        to: '',
        // Below the stop rules' variable picker, a row without a port.
        row: 7,
      },
    ])
  })

  it('given a listed search loop, when its reads are listed, then each candidate slot source counts', () => {
    const search = {
      ...lambda('best', []),
      type: {
        kind: 'SearchLoop' as const,
        compareBy: 'HIGHER_WINS' as const,
        score: {
          id: 'score',
        },
        inputs: [],
        candidates: {
          kind: 'Listed' as const,
          slots: [
            {
              id: {
                id: 'fat',
              },
              unitLabel: '%',
            },
          ],
          candidates: [
            {
              inputs: [
                {
                  id: 'lowFat',
                },
              ],
            },
            {
              inputs: [
                null,
              ],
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
      x: 560 + CARD.width + CARD.margin,
      // Half a margin below the loop's one output row, which stands over the inner canvas's padding.
      y: CARD.row - CARD.loopPadding + CARD.margin / 2,
      width: CARD.repeatEdge,
    })
    expect(inner.width).toBe(560 + CARD.width + CARD.margin + CARD.repeatEdge)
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
  it('given a repeat loop with a variable, when its edge rows are listed, then its variables, its stop rules with a variable picker under them, and its outputs follow', () => {
    expect(edgeRowsOf(savingsLoop()).map(edgeRowText)).toEqual([
      'Variables after each run',
      'balance ← nextBalance',
      'new variable ← ',
      'Stop when, after a run',
      'new stop rule ← ',
      '(variable picker)',
      'Outputs',
      'nextBalance ← nextBalance',
      'new output ← ',
    ])
  })

  it('given a repeat loop without variables, when its edge rows are listed, then there is no variable picker', () => {
    const loop = {
      ...savingsLoop(),
      variables: [],
    }

    expect(edgeRowsOf(loop).map(edgeRowText)).not.toContain('(variable picker)')
  })

  it("given a search loop, when its canvas is sized, then its edge is narrower than a repeat loop's: it holds only labels and pipes", () => {
    const search = newBlock('SearchLoop', 'pick', 0, 0)

    const inner = canvasBox([], search)

    expect(inner.edge?.width).toBe(CARD.searchEdge)
    expect(CARD.searchEdge).toBeLessThan(CARD.repeatEdge)
  })

  it('given a block dropped on a variable, when connected, then the variable is updated from it', () => {
    const loop = savingsLoop()

    connectEdge(
      loop,
      {
        kind: 'variable',
        index: 0,
      },
      'fee',
    )

    expect(loop.variables[0].update.id).toBe('fee')
  })

  it('given a block, then a variable, dropped on the new-stop-rule port, when connected, then each makes a rule starting as more than 0; disconnecting one removes it', () => {
    const loop = savingsLoop()
    const newRule = {
      kind: 'newStopRule' as const,
    }

    connectEdge(loop, newRule, 'nextBalance')
    connectEdge(loop, newRule, 'savings.balance')
    connectEdge(
      loop,
      {
        kind: 'stopRule',
        index: 0,
      },
      '',
    )

    expect(loop.breakWhen).toEqual([
      {
        condition: 'MORE_THAN',
        inputId: {
          id: 'savings.balance',
        },
        value: 0,
      },
    ])
  })

  it('given a block dropped on the new-variable port, when connected, then a variable named after it starts unconnected', () => {
    const loop = savingsLoop()

    connectEdge(
      loop,
      {
        kind: 'newVariable',
      },
      'fee',
    )

    expect(loop.variables.at(-1)).toEqual({
      name: {
        id: 'fee',
      },
      start: {
        id: '',
      },
      update: {
        id: 'fee',
      },
    })
  })

  it('given a block dropped on the new-output port twice, when connected, then it is one output', () => {
    const loop = savingsLoop()
    const newOutput = {
      kind: 'newOutput' as const,
    }

    connectEdge(loop, newOutput, 'bonus')
    connectEdge(loop, newOutput, 'bonus')

    expect(loop.outputs.map((output) => `${output.name.id}=${output.from.id}`)).toEqual([
      'nextBalance=nextBalance',
      'bonus=bonus',
    ])
  })

  it('given a loop output inside dropped on the new-output port, when connected, then the output is named after it, numbered when taken', () => {
    const loop = savingsLoop()
    const newOutput = {
      kind: 'newOutput' as const,
    }

    connectEdge(loop, newOutput, 'check.nextBalance')

    expect(loop.outputs.at(-1)).toEqual({
      name: {
        id: 'nextBalance2',
      },
      from: {
        id: 'check.nextBalance',
      },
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
    )

    expect(loop.outputs).toEqual([])
  })
})
