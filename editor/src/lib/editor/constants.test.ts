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

const names = (nodes: AlgorithmBlock[]) => nodes.map((node) => node.name.id)

const scopeOfTop = (nodes: AlgorithmBlock[]) =>
  scopeOf(
    {
      name: 'test',
      version: '1',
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
      {
        id: 'income',
      },
      {
        id: 'step',
      },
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

    expect(freeBlockName('Constant', nodes, scopeOfTop(nodes))).toBe('constant3')
  })
})

describe('a new loop', () => {
  const emptyDefinition = (): AlgorithmDefinition => ({
    name: 'test',
    version: '1',
    nodes: [],
  })

  it('given an empty canvas, when a repeat loop is added, then its range reads three new constants, 1 to 10 every 1, named after the range', () => {
    const definition = emptyDefinition()

    addBlock(definition, [], 'RepeatLoop', [])

    const loop = definition.nodes[0]
    expect(loop.type.kind === 'RepeatLoop' && loop.type.range).toEqual({
      id: {
        id: 'run',
      },
      unitLabel: '',
      start: {
        id: 'runFrom',
      },
      end: {
        id: 'runTo',
      },
      interval: {
        id: 'runEvery',
      },
    })
    expect(definition.nodes.slice(1)).toEqual([
      constant('runFrom', 1),
      constant('runTo', 10),
      constant('runEvery', 1),
    ])
  })

  it("given a loop's constants already on the canvas, when a second loop is added, then its constants are numbered and it sits clear of the first", () => {
    const definition = emptyDefinition()

    addBlock(definition, [], 'RepeatLoop', [])
    addBlock(definition, [], 'SearchLoop', [])

    expect(names(definition.nodes)).toEqual([
      'repeat1',
      'runFrom',
      'runTo',
      'runEvery',
      'search1',
      'valueFrom',
      'valueTo',
      'valueEvery',
    ])
    expect(definition.nodes[4].uiPosX).toBeGreaterThan(definition.nodes[0].uiPosX)
  })
})

describe('dropping constants nothing reads', () => {
  it("given constants a loop's range reads, when dropped, then they stay", () => {
    const definition = savingsDefinition()

    dropUnreadConstants(definition.nodes, null)

    expect(names(definition.nodes)).toEqual([
      'savings',
      'report',
      'savingsStart',
      'savingsEnd',
      'savingsStep',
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

  it("given constants around and inside a loop, when dropped from the top, then both canvases lose the unread ones and keep what the loop's input and inner edge read", () => {
    const definition = savingsDefinition()
    const savings = definition.nodes[0]
    if (savings.type.kind !== 'RepeatLoop') throw new Error('the fixture starts with a repeat loop')
    definition.nodes.push(constant('startBalance', 100), constant('unread', 0))
    savings.type.inputs.push({
      id: {
        id: 'start',
      },
      unitLabel: 'EUR',
      source: {
        id: 'startBalance',
      },
    })
    savings.type.nodes.push(constant('limit', 5), constant('letGo', 1))
    savings.type.outputs.push({
      name: {
        id: 'limit',
      },
      from: {
        id: 'limit',
      },
    })

    dropUnreadConstants(definition.nodes, null)

    expect(names(definition.nodes)).toEqual([
      'savings',
      'report',
      'savingsStart',
      'savingsEnd',
      'savingsStep',
      'startBalance',
    ])
    expect(names(savings.type.nodes)).toContain('limit')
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
