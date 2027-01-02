import type { RunVariable } from './runVariable'

/** What the page asks the run worker: run this definition's JSON with these host inputs. */
export type RunRequest = {
  id: number
  json: string
  variables: RunVariable[]
}
