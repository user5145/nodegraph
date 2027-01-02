import { describe, expect, it } from 'vitest'
import type { LastRun } from './lastRun'
import type { RunReport } from './runReport'
import { runStatusOf } from './runStatusOf'

const ran = (outcome: RunReport['outcome'], message = ''): LastRun => ({
  report: {
    outcome,
    message,
    results: new Map(),
  },
  took: 12.4,
  input: '',
})

describe('runStatusOf', () => {
  it('given no run yet, when shown, then it says what Run does', () => {
    expect(runStatusOf(undefined, false)).toBe(
      'Runs the algorithm here, the host inputs at their mock values.',
    )
  })

  it('given a run going, when shown, then it says so, whatever ran before', () => {
    expect(runStatusOf(ran('completed'), true)).toBe('Running…')
  })

  it('given how the last run went, when shown, then it says it in a sentence', () => {
    expect(runStatusOf(ran('completed'), false)).toBe('Ran in 12 ms.')
    expect(runStatusOf(ran('stopped', 'growth: its lambda failed: rate'), false)).toBe(
      'Stopped: growth: its lambda failed: rate',
    )
    expect(runStatusOf(ran('ruled out', 'share: a divisor of 0'), false)).toBe(
      'Ruled out: share: a divisor of 0',
    )
    expect(runStatusOf(ran('rejected', 'interest: no lambda was passed for it'), false)).toBe(
      "Didn't run: interest: no lambda was passed for it",
    )
    expect(runStatusOf(ran('failed', 'the run crashed'), false)).toBe(
      "It couldn't run: the run crashed",
    )
  })
})
