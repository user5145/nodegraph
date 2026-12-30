// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { lambda, savingsDefinition } from './__fixtures__/savingsDefinition'
import { addBlock } from './addBlock'
import { freeBlockName } from './freeBlockName'
import { freeSpot } from './freeSpot'
import { loopKeyAt } from './loopKeyAt'
import { loopTargets } from './loopTargets'
import { movedBlockKey } from './movedBlockKey'
import { newBlock } from './newBlock'
import { scopeOf } from './scopeOf'

// Adding a block from the menu: where it goes, what it is called, and which loop takes it.

const card = (x: number, y: number, width = 240, height = 100) => ({
  x,
  y,
  width,
  height,
})
const size = {
  width: 240,
  height: 100,
}

describe('where a new block goes', () => {
  it('given an empty canvas, when placed, then it goes to the top left', () => {
    expect(freeSpot([], size)).toEqual({
      x: 20,
      y: 20,
    })
  })

  it('given a gap in the top row wide enough with margins, when placed, then it takes the gap', () => {
    const cards = [
      card(20, 20),
      card(640, 20),
    ]

    expect(freeSpot(cards, size)).toEqual({
      x: 300,
      y: 20,
    })
  })

  it('given a gap too narrow for the margins, when placed, then it goes past the last card in the row', () => {
    const cards = [
      card(20, 20),
      card(560, 20),
    ]

    expect(freeSpot(cards, size)).toEqual({
      x: 840,
      y: 20,
    })
  })

  it('given cards only below the top row, when placed, then they leave the top row free', () => {
    expect(
      freeSpot(
        [
          card(20, 400),
        ],
        size,
      ),
    ).toEqual({
      x: 20,
      y: 20,
    })
  })
})

describe('what a new block is called', () => {
  it('given taken names and a host input of the same pattern, when named, then the first free number is used', () => {
    const nodes = [
      lambda('threshold1', []),
      lambda('threshold3', []),
    ]
    const scope = {
      blocks: [],
      constants: [],
      loopValues: [],
      variables: [],
      runInputs: [
        'threshold2',
      ],
    }

    expect(freeBlockName('Threshold', nodes, scope)).toBe('threshold4')
    expect(freeBlockName('RepeatLoop', nodes, scope)).toBe('repeat1')
  })
})

describe('which loops can take new blocks', () => {
  it('given a loop inside a loop, when listed, then the outer comes first and each is named by its path', () => {
    const inner: AlgorithmBlock = {
      ...newBlock('SearchLoop', 'best', 0, 0),
    }
    const definition = savingsDefinition()
    const savings = definition.nodes[0].type
    if (savings.kind !== 'RepeatLoop') throw new Error('fixture changed')
    savings.nodes.push(inner)

    expect(loopTargets(definition.nodes)).toEqual([
      {
        key: 'savings',
        label: 'savings',
      },
      {
        key: 'savings/best',
        label: 'savings › best',
      },
    ])
  })

  it('given a loop renamed, when a key in or under it moves, then the others stay', () => {
    expect(movedBlockKey('savings/best', 'savings', 'fund')).toBe('fund/best')
    expect(movedBlockKey('savings', 'savings', 'fund')).toBe('fund')
    expect(movedBlockKey('savingsPlan', 'savings', 'fund')).toBe('savingsPlan')
  })
})

describe('adding a block', () => {
  it('given a loop picked, when a block is added, then it lands in the loop clear of the blocks there and is named freely', () => {
    const definition = savingsDefinition()

    const key = addBlock(
      definition,
      [
        'savings',
      ],
      'Threshold',
      [],
    )

    const savings = definition.nodes[0].type
    if (savings.kind !== 'RepeatLoop') throw new Error('fixture changed')
    const added = savings.nodes.at(-1)
    expect(key).toBe('savings/threshold1')
    expect(added?.name.id).toBe('threshold1')
    expect(added?.type.kind).toBe('Threshold')
    expect(added?.uiPosY).toBe(20)
    expect(added?.uiPosX).toBeGreaterThanOrEqual(560 + 240 + 40)
    // savings, report and the savings range's three constants, as before
    expect(definition.nodes).toHaveLength(5)
  })

  it('given the top level, when a loop is added, then it is an empty loop whose range reads constants beside it', () => {
    const definition = savingsDefinition()

    addBlock(definition, [], 'RepeatLoop', [])

    const added = definition.nodes.find((node) => node.name.id === 'repeat1')
    expect(added?.type).toMatchObject({
      kind: 'RepeatLoop',
      nodes: [],
      outputs: [],
      range: {
        start: {
          id: 'runFrom',
        },
        end: {
          id: 'runTo',
        },
        interval: {
          id: 'runEvery',
        },
      },
    })
    expect(scopeOf(definition, []).blocks).toContain('savings.nextBalance')
  })

  it('given a path to no loop, when a block is added, then nothing is added', () => {
    const definition = savingsDefinition()

    expect(
      addBlock(
        definition,
        [
          'nowhere',
        ],
        'Lambda',
        [],
      ),
    ).toBe('')
    // savings, report and the savings range's three constants, as before
    expect(definition.nodes).toHaveLength(5)
  })
})

describe('which loop a click picks', () => {
  function page() {
    document.body.innerHTML = `
      <div data-pan-surface class="top">
        <article data-loop-key="savings" class="loop">
          <div class="header"><span class="name">savings</span></div>
          <div class="inner">
            <div data-pan-surface class="innerCanvas">
              <article class="plain"><span class="name">interest</span></article>
            </div>
          </div>
        </article>
      </div>`
    return (selector: string) => document.querySelector(selector) as Element
  }

  it("given a click on a loop's header or frame, when read, then it picks that loop", () => {
    const at = page()

    expect(loopKeyAt(at('.loop .header .name'))).toBe('savings')
    expect(loopKeyAt(at('.inner'))).toBe('savings')
  })

  it("given a click on the loop's inner canvas, a block inside it or the top background, when read, then it picks none", () => {
    const at = page()

    expect(loopKeyAt(at('.innerCanvas'))).toBeNull()
    expect(loopKeyAt(at('.plain .name'))).toBeNull()
    expect(loopKeyAt(at('.top'))).toBeNull()
  })
})
