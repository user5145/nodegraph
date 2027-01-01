import { describe, expect, it } from 'vitest'
import type { AlgorithmBlock, AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import { constant, lambda, savingsDefinition } from './__fixtures__/savingsDefinition'
import { addBlock } from './addBlock'
import { addConstant } from './addConstant'
import { canvasBox } from './canvasBox'
import { dropUnreadConstants } from './dropUnreadConstants'
import { freeBlockName } from './freeBlockName'
import { scopeOf } from './scopeOf'
import { wiresOf } from './wiresOf'

// Constants: blocks of a canvas in the definition, each held by the one input row reading it.

const names = (nodes: AlgorithmBlock[]) => nodes.map((node) => node.name)

const scopeOfTop = (nodes: AlgorithmBlock[]) =>
  scopeOf(
    {
      name: 'test',
      nodes,
    },
    [],
  )

describe('adding a constant to a row', () => {
  it("given a lambda's spare row, when a constant step = 5 is added, then the canvas gets it and the lambda reads it as a new input", () => {
    const amount = lambda('amount', [
      'income',
    ])
    const nodes = [
      amount,
    ]

    addConstant(
      nodes,
      amount,
      {
        kind: 'spare',
      },
      'step',
      5,
    )

    expect(nodes[1]).toEqual(constant('step', 5))
    expect(amount.input).toEqual([
      'income',
      'step',
    ])
  })

  it('given constant1 is a block and constant2 comes from the host, when a name is picked for a new constant, then it is constant3', () => {
    const nodes = [
      constant('constant1', 1),
      lambda('amount', [
        'constant1',
        'constant2',
      ]),
    ]

    expect(freeBlockName('Constant', nodes, scopeOfTop(nodes), nodes)).toBe('constant3')
  })
})

describe('a new loop', () => {
  const emptyDefinition = (): AlgorithmDefinition => ({
    name: 'test',
    nodes: [],
  })

  it('given an empty canvas, when a search loop is added, then its range reads three new constants, 1 to 10 every 1, named after the loop', () => {
    const definition = emptyDefinition()

    addBlock(definition, [], 'SearchLoop', [])

    const loop = definition.nodes[0]
    expect(loop.type.kind === 'SearchLoop' && loop.type.candidates).toEqual({
      kind: 'Ranged',
      start: 'search1From',
      end: 'search1To',
      interval: 'search1Every',
    })
    expect(definition.nodes.slice(1)).toEqual([
      constant('search1From', 1),
      constant('search1To', 10),
      constant('search1Every', 1),
    ])
  })

  it('given an empty canvas, when a repeat loop is added, then it comes alone: it has no range to read', () => {
    const definition = emptyDefinition()

    addBlock(definition, [], 'RepeatLoop', [])

    expect(names(definition.nodes)).toEqual([
      'repeat1',
    ])
  })

  it("given a search's constants already on the canvas, when a second search is added, then its constants are named after it and it sits clear of the first", () => {
    const definition = emptyDefinition()

    addBlock(definition, [], 'SearchLoop', [])
    addBlock(definition, [], 'SearchLoop', [])

    expect(names(definition.nodes)).toEqual([
      'search1',
      'search1From',
      'search1To',
      'search1Every',
      'search2',
      'search2From',
      'search2To',
      'search2Every',
    ])
    expect(definition.nodes[4].uiPosX).toBeGreaterThan(definition.nodes[0].uiPosX)
  })
})

describe('dropping constants nothing reads', () => {
  it("given constants a search's range reads, when dropped, then they stay", () => {
    const definition = savingsDefinition()
    addBlock(definition, [], 'SearchLoop', [])

    dropUnreadConstants(definition.nodes, null)

    expect(names(definition.nodes)).toEqual([
      'savings',
      'report',
      'search1',
      'search1From',
      'search1To',
      'search1Every',
    ])
  })

  it('given a constant its row let go of and one still read, when dropped, then only the read one stays', () => {
    const nodes = [
      lambda('amount', [
        'kept',
      ]),
      constant('kept', 1),
      constant('letGo', 2),
    ]

    dropUnreadConstants(nodes, null)

    expect(names(nodes)).toEqual([
      'amount',
      'kept',
    ])
  })

  it('given constants around and inside a loop, when dropped from the top, then both canvases lose the unread ones and keep what blocks inside and the inner edge read, the number a stop rule compares with too', () => {
    const definition = savingsDefinition()
    const savings = definition.nodes[0]
    if (savings.type.kind !== 'RepeatLoop') throw new Error('the fixture starts with a repeat loop')
    definition.nodes.push(constant('unread', 0))
    savings.type.nodes.push(constant('limit', 5), constant('letGo', 1))
    savings.type.outputs.push({
      name: 'limit',
      from: 'limit',
    })

    dropUnreadConstants(definition.nodes, null)

    expect(names(definition.nodes)).toEqual([
      'savings',
      'report',
    ])
    expect(names(savings.type.nodes)).toEqual(
      expect.arrayContaining([
        'oneMonth',
        'goal',
        'limit',
      ]),
    )
    expect(names(savings.type.nodes)).not.toContain('letGo')
  })
})

describe('a constant on its canvas', () => {
  const nodes = () => [
    lambda('amount', [
      'step',
    ]),
    constant('step', 5),
  ]

  it('given a constant, when the scope is read, then it is a constant: neither a block a pipe carries nor a host input', () => {
    const scope = scopeOfTop(nodes())

    expect(scope.blocks).toEqual([
      'amount',
    ])
    expect(scope.constants).toEqual([
      'step',
    ])
    expect(scope.runInputs).toEqual([])
  })

  it('given a lambda reading a constant, when drawn, then no pipe runs to it and the constant has no card', () => {
    const canvas = nodes()

    expect(wiresOf(canvas, null)).toEqual([])
    expect(Object.keys(canvasBox(canvas, null).cards)).toEqual([
      'amount',
    ])
  })
})
