import { InputValueDto, NodeResult, type Step, Step as Steps } from 'nodegraph'
import { describe, expect, it } from 'vitest'
import { blockResultsOf } from './blockResultsOf'

// What each card shows from a run's trace: a value per run, a search loop's winner only, nothing
// ruled out, every error.

const value = (id: string, number: number): Step =>
  new Steps.Value({
    id,
    result: new NodeResult.Success(new InputValueDto.NumberValue(number)),
  })

const failure = (id: string, reason: string): Step =>
  new Steps.Value({
    id,
    result: new NodeResult.Error({
      reason,
    }),
  })

const ruledOut = (id: string): Step =>
  new Steps.Value({
    id,
    result: new NodeResult.OutOfRange({
      reason: 'a divisor of 0',
    }),
  })

const repeat = (id: string, runs: Step[][], number = runs.length): Step =>
  new Steps.Repeat({
    id,
    result: new NodeResult.Success(new InputValueDto.NumberValue(number)),
    runs: runs.map((steps, index) => ({
      number: BigInt(index + 1),
      variables: new Map(),
      steps,
    })),
  })

const search = (
  id: string,
  candidates: {
    won: boolean
    steps: Step[]
  }[],
): Step =>
  new Steps.Search({
    id,
    result: new NodeResult.Success(new InputValueDto.NumberValue(1)),
    candidates: candidates.map(({ won, steps }, index) => ({
      number: BigInt(index + 1),
      won,
      result: new NodeResult.Success(new InputValueDto.NumberValue(0)),
      steps,
    })),
  })

describe('blockResultsOf', () => {
  it('given blocks at the top level, when read, then each has the one value it returned', () => {
    const results = blockResultsOf([
      value('total', 5),
      value('double', 10),
    ])

    expect(results.get('total')).toEqual([
      {
        kind: 'value',
        value: 5,
      },
    ])
    expect(results.get('double')).toEqual([
      {
        kind: 'value',
        value: 10,
      },
    ])
  })

  it('given a block in a repeat loop, when read, then it has a value per run, in order, under the loop', () => {
    const results = blockResultsOf([
      repeat('count', [
        [
          value('next', 1),
        ],
        [
          value('next', 2),
        ],
        [
          value('next', 3),
        ],
      ]),
    ])

    expect(
      results.get('count/next')?.map((result) => result.kind === 'value' && result.value),
    ).toEqual([
      1,
      2,
      3,
    ])
    expect(results.get('count')).toEqual([
      {
        kind: 'value',
        value: 3,
      },
    ])
  })

  it('given a search loop, when read, then only the winning candidate shows, and what was ruled out nowhere', () => {
    const results = blockResultsOf([
      search('best', [
        {
          won: false,
          steps: [
            value('score', 1),
          ],
        },
        {
          won: true,
          steps: [
            value('score', 7),
          ],
        },
        {
          won: false,
          steps: [
            ruledOut('score'),
          ],
        },
      ]),
    ])

    expect(results.get('best/score')).toEqual([
      {
        kind: 'value',
        value: 7,
      },
    ])
  })

  it('given an error in a candidate that did not win, when read, then it still shows: it stopped the run', () => {
    const results = blockResultsOf([
      search('best', [
        {
          won: false,
          steps: [
            failure('score', 'its lambda failed: no rate'),
          ],
        },
      ]),
    ])

    expect(results.get('best/score')).toEqual([
      {
        kind: 'error',
        reason: 'its lambda failed: no rate',
      },
    ])
  })

  it('given a search loop inside a repeat loop, when read, then each run adds its winner, under both loops', () => {
    const results = blockResultsOf([
      repeat('years', [
        [
          search('best', [
            {
              won: true,
              steps: [
                value('score', 4),
              ],
            },
          ]),
        ],
        [
          search('best', [
            {
              won: false,
              steps: [
                value('score', 0),
              ],
            },
            {
              won: true,
              steps: [
                value('score', 9),
              ],
            },
          ]),
        ],
      ]),
    ])

    expect(
      results.get('years/best/score')?.map((result) => result.kind === 'value' && result.value),
    ).toEqual([
      4,
      9,
    ])
  })

  it('given a block ruled out of range at the top level, when read, then it has nothing to show', () => {
    const results = blockResultsOf([
      ruledOut('share'),
    ])

    expect(results.has('share')).toBe(false)
  })
})
