import { describe, expect, it } from 'vitest'
import { AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import { canvasBox } from './canvasBox'
import { sampleDefinition } from './sampleDefinition'
import { scopeOf } from './scopeOf'
import { wiresOf } from './wiresOf'

// The algorithm the editor opens with.

describe('the sample algorithm', () => {
  it('given the sample, when read, then it is a definition named sample whose three cards pass values along one chain, fed by the host inputs a and b', () => {
    const sample = sampleDefinition()

    expect(AlgorithmDefinition.safeParse(sample).success).toBe(true)
    expect(sample.name).toBe('sample')
    expect(Object.keys(canvasBox(sample.nodes, null).cards)).toEqual([
      'total',
      'double',
      'capped',
    ])
    expect(
      wiresOf(sample.nodes, null).map((wire) => `${wire.from} → ${wire.to} row ${wire.row}`),
    ).toEqual([
      'total → double row 0',
      'double → capped row 0',
      'double → capped row 2',
    ])
    expect(scopeOf(sample, []).runInputs).toEqual([
      'a',
      'b',
    ])
  })

  it('given a sample changed, when another is made, then the new one is as it was', () => {
    sampleDefinition().nodes.pop()

    expect(sampleDefinition().nodes).toHaveLength(5)
  })
})
