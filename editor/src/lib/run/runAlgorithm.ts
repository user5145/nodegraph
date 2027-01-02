import { log } from '$lib/log'
import type { RunReport } from './runReport'
import type { RunRequest } from './runRequest'
import type { RunResponse } from './runResponse'
import type { RunVariable } from './runVariable'

/**
 * The library bounds every loop and every Wasm call, so a run ends; one still going after a minute
 * (the first includes loading the library) has its worker stopped, so the page never waits on it.
 */
const TIMEOUT_MS = 60_000

type Pending = {
  resolve: (report: RunReport) => void
  timer: ReturnType<typeof setTimeout>
}

let worker: Worker | undefined
let nextId = 1
const pending = new Map<number, Pending>()

/**
 * Runs a definition's JSON through the library compiled to Wasm, in a Web Worker so the page never
 * freezes: host blocks run their mocks, host inputs take their mock values. Never rejects: a run
 * that breaks, or takes too long, fails its report with why. Logs sizes and times, never values.
 */
export async function runAlgorithm(json: string, variables: RunVariable[]): Promise<RunReport> {
  const started = performance.now()
  log.debug('run', `running ${json.length} characters with ${variables.length} host inputs`)
  const report = await answerOf({
    id: nextId++,
    json,
    variables,
  })
  log.info('run', `${report.outcome} in ${Math.round(performance.now() - started)} ms`)
  return report
}

function answerOf(request: RunRequest): Promise<RunReport> {
  return new Promise((resolve) => {
    const timer = setTimeout(
      () => stopWorker('the run took over a minute, so it was stopped'),
      TIMEOUT_MS,
    )
    pending.set(request.id, {
      resolve,
      timer,
    })
    runningWorker().postMessage(request)
  })
}

/** The worker, started with the first run and again after one was stopped. */
function runningWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./runWorker.ts', import.meta.url), {
    type: 'module',
  })
  worker.addEventListener('message', (event: MessageEvent<RunResponse>) => {
    settle(event.data.id, event.data.report)
  })
  worker.addEventListener('error', (event) => {
    log.error('run', 'the run worker crashed', event.message)
    stopWorker(`the run crashed: ${event.message}`)
  })
  return worker
}

function settle(id: number, report: RunReport) {
  const request = pending.get(id)
  if (!request) return
  clearTimeout(request.timer)
  pending.delete(id)
  request.resolve(report)
}

/** Stops the worker, so nothing it runs can go on, and fails every run it still had. */
function stopWorker(reason: string) {
  worker?.terminate()
  worker = undefined
  for (const id of [
    ...pending.keys(),
  ]) {
    settle(id, {
      outcome: 'failed',
      message: reason,
      results: new Map(),
    })
  }
}
