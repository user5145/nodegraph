import asc from 'assemblyscript/asc'
import glue from '../../../../lambda/assemblyscript/glue.ts?raw'
import api from '../../../../lambda/assemblyscript/nodegraph.ts?raw'
import { compileAssemblyScript } from '../compileAssemblyScript'
import type { CompileRequest } from '../compileRequest'
import type { CompileResponse } from '../compileResponse'

/**
 * Stands in for the browser's Worker, which Node and jsdom don't have, behind compileLambda. It keeps
 * what the page posts and answers through its message event, as the real worker does: when a spec
 * says so, or at once with the real compiler while `compilesOnPost` is set.
 */
export class FakeCompileWorker extends EventTarget {
  static started: FakeCompileWorker[] = []
  static compilesOnPost = false
  readonly requests: CompileRequest[] = []
  terminated = false

  constructor(
    readonly url: URL,
    readonly options: WorkerOptions,
  ) {
    super()
    FakeCompileWorker.started.push(this)
  }

  postMessage(request: CompileRequest) {
    this.requests.push(request)
    if (FakeCompileWorker.compilesOnPost) void this.compile(request)
  }

  terminate() {
    this.terminated = true
  }

  answer(response: CompileResponse) {
    this.dispatchEvent(
      new MessageEvent('message', {
        data: response,
      }),
    )
  }

  /** Answers a request as the real worker would: compiles it with the real compiler. */
  async compile(request: CompileRequest) {
    this.answer({
      id: request.id,
      build: await compileAssemblyScript(
        asc,
        {
          glue,
          api,
        },
        request.source,
      ),
    })
  }

  crash(message: string) {
    this.dispatchEvent(
      Object.assign(new Event('error'), {
        message,
      }),
    )
  }
}
