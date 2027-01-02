import { type RunOutcome, RunOutcome_Tags } from 'nodegraph'
import { blockResultsOf } from './blockResultsOf'
import type { RunReport } from './runReport'

/** The library's outcome of a run, as the editor shows it. */
export function runReportOf(outcome: RunOutcome): RunReport {
  switch (outcome.tag) {
    case RunOutcome_Tags.Completed:
      return {
        outcome: 'completed',
        message: '',
        results: blockResultsOf(outcome.inner.steps),
      }
    case RunOutcome_Tags.Stopped:
      return {
        outcome: 'stopped',
        message: outcome.inner.reason,
        results: blockResultsOf(outcome.inner.steps),
      }
    case RunOutcome_Tags.RuledOut:
      return {
        outcome: 'ruled out',
        message: outcome.inner.reason,
        results: blockResultsOf(outcome.inner.steps),
      }
    case RunOutcome_Tags.Rejected:
      return {
        outcome: 'rejected',
        message: outcome.inner.problems.join('\n'),
        results: new Map(),
      }
  }
}
