import { type NodeResult, NodeResult_Tags, type Step, Step_Tags } from 'nodegraph'
import { blockKey } from '$lib/editor/blockKey'
import type { BlockResult } from './blockResult'

/**
 * What each block returned in a run, by block key, in the order it returned it: once for a block at
 * the top level, once a run for a block in a repeat loop. Of a search loop, only the winning
 * candidate's run shows: the others were tried and dropped. What was ruled out of range shows
 * nowhere. An error always shows, wherever it happened: it is what stopped the run.
 */
export function blockResultsOf(steps: readonly Step[]): Map<string, BlockResult[]> {
  const results = new Map<string, BlockResult[]>()
  collect(steps, [], true, results)
  return results
}

/** Adds what the blocks of `steps`, on the canvas at `path`, returned; only errors unless `shown`. */
function collect(
  steps: readonly Step[],
  path: string[],
  shown: boolean,
  results: Map<string, BlockResult[]>,
) {
  for (const step of steps) {
    const { id, result } = step.inner
    add(results, blockKey(path, id), result, shown)
    const inside = [
      ...path,
      id,
    ]
    if (step.tag === Step_Tags.Repeat) {
      for (const run of step.inner.runs) collect(run.steps, inside, shown, results)
    } else if (step.tag === Step_Tags.Search) {
      for (const candidate of step.inner.candidates)
        collect(candidate.steps, inside, shown && candidate.won, results)
    }
  }
}

function add(results: Map<string, BlockResult[]>, key: string, result: NodeResult, shown: boolean) {
  const returned = blockResultOf(result, shown)
  if (returned === undefined) return
  const earlier = results.get(key)
  if (earlier) earlier.push(returned)
  else
    results.set(key, [
      returned,
    ])
}

function blockResultOf(result: NodeResult, shown: boolean): BlockResult | undefined {
  switch (result.tag) {
    case NodeResult_Tags.Success:
      return shown
        ? {
            kind: 'value',
            value: result.inner[0].inner[0],
          }
        : undefined
    case NodeResult_Tags.Error:
      return {
        kind: 'error',
        reason: result.inner.reason,
      }
    case NodeResult_Tags.OutOfRange:
      return undefined
  }
}
