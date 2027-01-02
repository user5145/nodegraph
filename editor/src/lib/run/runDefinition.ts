import { type AlgorithmFacade, HashStrategy, InputValueDto } from 'nodegraph'
import type { RunReport } from './runReport'
import { runReportOf } from './runReportOf'
import type { RunVariable } from './runVariable'

/**
 * Runs a definition's JSON through the library with the host mocked, as the editor tries one: host
 * blocks run their mock Wasm, code blocks their own, and the host inputs take their mock values.
 * Hashes aren't checked: the Wasm is the editor's own. Never throws: JSON the library can't read
 * fails the report.
 */
export function runDefinition(
  facade: AlgorithmFacade,
  json: string,
  variables: readonly RunVariable[],
): RunReport {
  const values = new Map(
    variables.map(({ id, value }) => [
      id,
      new InputValueDto.NumberValue(value),
    ]),
  )
  try {
    return runReportOf(facade.runJson(json, values, new Map(), new Map(), HashStrategy.Off, true))
  } catch (error) {
    return {
      outcome: 'failed',
      message: `the library couldn't read it: ${error instanceof Error ? error.message : String(error)}`,
      results: new Map(),
    }
  }
}
