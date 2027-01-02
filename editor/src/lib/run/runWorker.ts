// The Web Worker running definitions through the library compiled to Wasm, so a long run never
// freezes the page.

import type { AlgorithmFacade } from 'nodegraph'
import bindingWasm from 'nodegraph/nodegraph_js.wasm?url'
import type { RunReport } from './runReport'
import type { RunRequest } from './runRequest'
import type { RunResponse } from './runResponse'
import type { RunVariable } from './runVariable'

/** How many runs the library lets a loop take before it stops it. Fixed for now. */
const LOOP_LIMIT = 1000

let facade: Promise<AlgorithmFacade> | undefined

// Registered before anything is awaited, so no request arriving while the library loads is lost.
self.addEventListener('message', async (event: MessageEvent<RunRequest>) => {
  const { id, json, variables } = event.data
  const response: RunResponse = {
    id,
    report: await reportOf(json, variables),
  }
  self.postMessage(response)
})

async function reportOf(json: string, variables: RunVariable[]): Promise<RunReport> {
  try {
    const { runDefinition } = await import('./runDefinition')
    return runDefinition(await loadedFacade(), json, variables)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return {
      outcome: 'failed',
      message: `the library didn't load: ${reason}`,
      results: new Map(),
    }
  }
}

/** The library, opened the first time a run needs it; one facade serves every run. */
function loadedFacade(): Promise<AlgorithmFacade> {
  facade ??= import('nodegraph').then(async ({ AlgorithmFacade, uniffiInitAsync }) => {
    await uniffiInitAsync(new URL(bindingWasm, self.location.href))
    return new AlgorithmFacade(LOOP_LIMIT)
  })
  return facade
}
