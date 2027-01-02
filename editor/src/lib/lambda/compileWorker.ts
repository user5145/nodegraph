// The Web Worker compiling lambdas, so the page never freezes while the compiler loads or runs.
import glue from '../../../lambda/assemblyscript/glue.ts?raw'
import api from '../../../lambda/assemblyscript/nodegraph.ts?raw'
import { compileAssemblyScript } from './compileAssemblyScript'
import type { CompileRequest } from './compileRequest'
import type { CompileResponse } from './compileResponse'
import type { LambdaBuild } from './lambdaBuild'

type Compiler = Awaited<typeof import('assemblyscript/asc')>['default']

let compiler: Promise<Compiler> | undefined

// Registered before anything is awaited: the compiler takes a while to start, and a message
// arriving while nothing listens is lost.
self.addEventListener('message', async (event: MessageEvent<CompileRequest>) => {
  const { id, source } = event.data
  const build = await buildOf(source)
  const response: CompileResponse = {
    id,
    build,
  }
  // the module moves to the page instead of being copied
  self.postMessage(response, {
    transfer:
      build.kind === 'built'
        ? [
            build.wasm.buffer,
          ]
        : [],
  })
})

async function buildOf(source: string): Promise<LambdaBuild> {
  try {
    return await compileAssemblyScript(
      await loadedCompiler(),
      {
        glue,
        api,
      },
      source,
    )
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return {
      kind: 'failed',
      problems: [
        {
          message: `the compiler failed: ${reason}`,
        },
      ],
    }
  }
}

/** The compiler, loaded the first time it's needed: it's about 2.7 MB compressed. */
function loadedCompiler(): Promise<Compiler> {
  compiler ??= import('assemblyscript/asc').then((module) => module.default)
  return compiler
}
