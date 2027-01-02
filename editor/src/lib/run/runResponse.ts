import type { RunReport } from './runReport'

/** The run worker's answer to the request with the same `id`. */
export type RunResponse = {
  id: number
  report: RunReport
}
