import type { RunReport } from './runReport'

/**
 * The last run the page made: its report, how long it took in milliseconds, and the input it ran
 * (the definition's JSON and the mock values), so an edit since tells its values stale.
 */
export type LastRun = {
  report: RunReport
  took: number
  input: string
}
