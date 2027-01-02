import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import defaultLambda from '../../../lambda/assemblyscript/lambda.ts?raw'
import { FakeCompileWorker as FakeWorker } from './__fixtures__/FakeCompileWorker'
import type { LambdaBuild } from './lambdaBuild'

const built = (bytes: number[]): LambdaBuild => ({
  kind: 'built',
  wasm: new Uint8Array(bytes),
})

/** compileLambda from a fresh module: its worker and pending compiles don't carry over from another spec. */
const freshCompileLambda = async () => (await import('./compileLambda')).compileLambda

/** Lets the compile post its request: it does so after a log line and a promise. */
const posted = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('compileLambda', () => {
  beforeEach(() => {
    vi.resetModules()
    FakeWorker.started = []
    vi.stubGlobal('Worker', FakeWorker)
    vi.spyOn(console, 'debug').mockImplementation(() => {})
    vi.spyOn(console, 'info').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('given the default lambda, when compiled, then the module the worker built comes back', async () => {
    // given
    const compileLambda = await freshCompileLambda()

    // when
    const compiling = compileLambda(defaultLambda)
    await posted()
    const [worker] = FakeWorker.started
    await worker.compile(worker.requests[0])
    const build = await compiling

    // then: a module worker, asked once
    expect(worker.options).toEqual({
      type: 'module',
    })
    expect(worker.requests).toHaveLength(1)
    expect(build.kind).toBe('built')
  })

  it('given two lambdas compiling at once, when the worker answers in reverse, then each gets its own build', async () => {
    // given
    const compileLambda = await freshCompileLambda()
    const first = compileLambda('first')
    const second = compileLambda('second')
    await posted()
    const [worker] = FakeWorker.started
    const [firstRequest, secondRequest] = worker.requests

    // when
    worker.answer({
      id: secondRequest.id,
      build: built([
        2,
      ]),
    })
    worker.answer({
      id: firstRequest.id,
      build: built([
        1,
      ]),
    })

    // then: one worker for both
    expect(FakeWorker.started).toHaveLength(1)
    expect(await first).toEqual(
      built([
        1,
      ]),
    )
    expect(await second).toEqual(
      built([
        2,
      ]),
    )
  })

  it('given a compile that never ends, when a minute passes, then it fails saying so and its worker is stopped', async () => {
    // given
    vi.useFakeTimers()
    const compileLambda = await freshCompileLambda()
    const compiling = compileLambda('export function calculate(): void { while (true) {} }')
    await vi.advanceTimersByTimeAsync(0)

    // when
    await vi.advanceTimersByTimeAsync(60_000)

    // then
    expect(await compiling).toEqual({
      kind: 'failed',
      problems: [
        {
          message: 'compiling took over a minute, so it was stopped',
        },
      ],
    })
    expect(FakeWorker.started[0].terminated).toBe(true)
  })

  it('given a worker that was stopped, when the next lambda compiles, then a new worker builds it', async () => {
    // given
    const compileLambda = await freshCompileLambda()
    const crashing = compileLambda('first')
    await posted()
    FakeWorker.started[0].crash('out of memory')
    await crashing

    // when
    const compiling = compileLambda('second')
    await posted()
    const replacement = FakeWorker.started[1]
    replacement.answer({
      id: replacement.requests[0].id,
      build: built([
        1,
      ]),
    })

    // then
    expect(FakeWorker.started).toHaveLength(2)
    expect(await compiling).toEqual(
      built([
        1,
      ]),
    )
  })

  it('given a worker that crashes, when a lambda compiles, then it fails with why', async () => {
    // given
    const compileLambda = await freshCompileLambda()
    const compiling = compileLambda('first')
    await posted()

    // when
    FakeWorker.started[0].crash('out of memory')

    // then
    expect(await compiling).toEqual({
      kind: 'failed',
      problems: [
        {
          message: 'the compiler crashed: out of memory',
        },
      ],
    })
    expect(FakeWorker.started[0].terminated).toBe(true)
  })
})
