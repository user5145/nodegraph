import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RunReport } from './runReport'
import type { RunRequest } from './runRequest'
import type { RunResponse } from './runResponse'

/** Stands in for the browser's Worker, which Node doesn't have: it answers only when a spec says so. */
class FakeRunWorker extends EventTarget {
  static started: FakeRunWorker[] = []
  readonly requests: RunRequest[] = []
  terminated = false

  constructor(
    readonly url: URL,
    readonly options: WorkerOptions,
  ) {
    super()
    FakeRunWorker.started.push(this)
  }

  postMessage(request: RunRequest) {
    this.requests.push(request)
  }

  terminate() {
    this.terminated = true
  }

  answer(response: RunResponse) {
    this.dispatchEvent(
      new MessageEvent('message', {
        data: response,
      }),
    )
  }
}

const completed: RunReport = {
  outcome: 'completed',
  message: '',
  results: new Map(),
}

/** runAlgorithm from a fresh module: its worker and pending runs don't carry over from another spec. */
const freshRunAlgorithm = async () => (await import('./runAlgorithm')).runAlgorithm

/** Lets the run post its request: it does so after a log line and a promise. */
const posted = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('runAlgorithm', () => {
  beforeEach(() => {
    vi.resetModules()
    FakeRunWorker.started = []
    vi.stubGlobal('Worker', FakeRunWorker)
    vi.spyOn(console, 'debug').mockImplementation(() => {})
    vi.spyOn(console, 'info').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('given a definition and mock values, when run, then the worker gets both and its report comes back', async () => {
    const runAlgorithm = await freshRunAlgorithm()
    const variables = [
      {
        id: 'a',
        value: 2,
      },
    ]

    const running = runAlgorithm('{"nodes":[]}', variables)
    await posted()
    const [worker] = FakeRunWorker.started
    worker.answer({
      id: worker.requests[0].id,
      report: completed,
    })

    expect(worker.options).toEqual({
      type: 'module',
    })
    expect(worker.requests[0]).toMatchObject({
      json: '{"nodes":[]}',
      variables,
    })
    expect(await running).toEqual(completed)
  })

  it('given a run that never ends, when a minute passes, then it fails saying so and its worker is stopped', async () => {
    vi.useFakeTimers()
    const runAlgorithm = await freshRunAlgorithm()
    const running = runAlgorithm('{"nodes":[]}', [])
    await vi.advanceTimersByTimeAsync(0)

    await vi.advanceTimersByTimeAsync(60_000)

    expect(await running).toEqual({
      outcome: 'failed',
      message: 'the run took over a minute, so it was stopped',
      results: new Map(),
    })
    expect(FakeRunWorker.started[0].terminated).toBe(true)
  })

  it('given a worker that crashes, when running, then the run fails with why and the next run gets a new worker', async () => {
    const runAlgorithm = await freshRunAlgorithm()
    const crashing = runAlgorithm('{"nodes":[]}', [])
    await posted()

    FakeRunWorker.started[0].dispatchEvent(
      Object.assign(new Event('error'), {
        message: 'out of memory',
      }),
    )
    const next = runAlgorithm('{"nodes":[]}', [])
    await posted()

    expect(await crashing).toMatchObject({
      outcome: 'failed',
      message: 'the run crashed: out of memory',
    })
    expect(FakeRunWorker.started).toHaveLength(2)
    FakeRunWorker.started[1].answer({
      id: FakeRunWorker.started[1].requests[0].id,
      report: completed,
    })
    expect(await next).toEqual(completed)
  })
})
