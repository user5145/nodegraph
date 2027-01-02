import { log } from '$lib/log'
import type { CompileRequest } from './compileRequest'
import type { CompileResponse } from './compileResponse'
import type { LambdaBuild } from './lambdaBuild'

/**
 * Enough to load the compiler the first time (about 2.7 MB compressed) on a slow line and compile;
 * a compile taking longer never ends, so its worker is stopped.
 */
const TIMEOUT_MS = 60_000

type Pending = {
  resolve: (build: LambdaBuild) => void
  timer: ReturnType<typeof setTimeout>
}

let worker: Worker | undefined
let nextId = 1
const pending = new Map<number, Pending>()

/**
 * Builds a lambda's AssemblyScript into a module of the library's lambda WIT world, in a Web Worker
 * so the page never freezes. Never rejects: a compile that breaks, or never ends, fails with why.
 * Logs sizes and times, never the code.
 */
export async function compileLambda(source: string): Promise<LambdaBuild> {
  const started = performance.now()
  log.debug('lambda', `compiling ${source.length} characters`)
  const build = await answerOf({
    id: nextId++,
    source,
  })
  const took = Math.round(performance.now() - started)
  if (build.kind === 'built') log.info('lambda', `built ${build.wasm.length} bytes in ${took} ms`)
  else log.info('lambda', `didn't build (${build.problems.length} problems) in ${took} ms`)
  return build
}

function answerOf(request: CompileRequest): Promise<LambdaBuild> {
  return new Promise((resolve) => {
    const timer = setTimeout(
      () => stopWorker('compiling took over a minute, so it was stopped'),
      TIMEOUT_MS,
    )
    pending.set(request.id, {
      resolve,
      timer,
    })
    runningWorker().postMessage(request)
  })
}

/** The worker, started with the first compile and again after one was stopped. */
function runningWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./compileWorker.ts', import.meta.url), {
    type: 'module',
  })
  worker.addEventListener('message', (event: MessageEvent<CompileResponse>) => {
    settle(event.data.id, event.data.build)
  })
  worker.addEventListener('error', (event) => {
    log.error('lambda', 'the compile worker crashed', event.message)
    stopWorker(`the compiler crashed: ${event.message}`)
  })
  return worker
}

function settle(id: number, build: LambdaBuild) {
  const request = pending.get(id)
  if (!request) return
  clearTimeout(request.timer)
  pending.delete(id)
  request.resolve(build)
}

/** Stops the worker, so nothing it runs can go on, and fails every compile it still had. */
function stopWorker(reason: string) {
  worker?.terminate()
  worker = undefined
  for (const id of [
    ...pending.keys(),
  ]) {
    settle(id, {
      kind: 'failed',
      problems: [
        {
          message: reason,
        },
      ],
    })
  }
}
