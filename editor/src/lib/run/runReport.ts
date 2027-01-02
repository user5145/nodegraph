import type { BlockResult } from './blockResult'

/**
 * How a run went, as the editor shows it: how it ended, why when it didn't complete (the library's
 * reason, or why the run itself failed), and what each block returned, by block key.
 */
export type RunReport = {
  outcome: 'completed' | 'stopped' | 'ruled out' | 'rejected' | 'failed'
  message: string
  results: ReadonlyMap<string, readonly BlockResult[]>
}
