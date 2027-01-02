import type { LastRun } from './lastRun'

/** The line under the Run button: what Run does, that it's running, or how the last run went. */
export function runStatusOf(last: LastRun | undefined, running: boolean): string {
  if (running) return 'Running…'
  if (last === undefined) return 'Runs the algorithm here, the host inputs at their mock values.'
  const { outcome, message } = last.report
  switch (outcome) {
    case 'completed':
      return `Ran in ${Math.round(last.took)} ms.`
    case 'stopped':
      return `Stopped: ${message}`
    case 'ruled out':
      return `Ruled out: ${message}`
    case 'rejected':
      return `Didn't run: ${message}`
    case 'failed':
      return `It couldn't run: ${message}`
  }
}
