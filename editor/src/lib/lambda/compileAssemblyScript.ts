import type { DiagnosticMessage, main } from 'assemblyscript/asc'
import type { BuildProblem } from './buildProblem'
import type { LambdaBuild } from './lambdaBuild'
import type { LambdaKitSources } from './lambdaKitSources'
import type { SourceRange } from './sourceRange'

/** The AssemblyScript compiler, however the caller loaded it (a browser worker, a Node script). */
type Compiler = {
  main: typeof main
}

// The files a lambda is compiled from, all in memory: the glue is the entry and imports the
// lambda's own code as ./lambda, which imports the API as ./nodegraph.
const GLUE = 'glue.ts'
const LAMBDA = 'lambda.ts'
const API = 'nodegraph.ts'
const OUTPUT = 'lambda.wasm'
/** DiagnosticCategory.Error: a const enum in the compiler's types, so it has no runtime value. */
const ERROR = 3
const SIGNATURE_HINT =
  'check that the lambda exports calculate(inputs: Map<InputId, InputValue>): Result'

// assemblyscript docs: https://cdn.jsdelivr.net/npm/assemblyscript@0.28.21/dist/asc.generated.d.ts
// (CompilerOptions) "Specifies the runtime variant to include in the program.", "Sets the maximum
// memory size in pages.", "Aliases a global object under another name."
const COMPILER_ARGUMENTS = [
  GLUE,
  '--outFile',
  OUTPUT,
  '--optimize',
  // its garbage collector runs by itself, so a lambda called in a long loop frees as it goes
  '--runtime',
  'incremental',
  // the library caps a lambda's memory at 16 MiB: 256 pages of 64 KiB
  '--maximumMemory',
  '256',
  // the library grants no imports, so AssemblyScript's env.abort becomes the glue's lambdaAbort
  '--use',
  'abort=glue/lambdaAbort',
  '--noColors',
]

/**
 * Compiles a lambda's AssemblyScript into a module of the library's lambda WIT world, with the kit's
 * glue and API around it. Nothing is read from or written to disk.
 */
export async function compileAssemblyScript(
  compiler: Compiler,
  kit: LambdaKitSources,
  lambdaSource: string,
): Promise<LambdaBuild> {
  const sources = new Map([
    [
      GLUE,
      kit.glue,
    ],
    [
      LAMBDA,
      lambdaSource,
    ],
    [
      API,
      kit.api,
    ],
  ])
  const problems: BuildProblem[] = []
  let wasm: Uint8Array<ArrayBuffer> | undefined
  const { error } = await compiler.main(COMPILER_ARGUMENTS, {
    // the compiler's API asks for null when there's no such file
    readFile: (name) => sources.get(name) ?? null,
    writeFile: (name, contents) => {
      // a copy of its own, not a view into the compiler's memory
      if (name === OUTPUT && contents instanceof Uint8Array) wasm = new Uint8Array(contents)
    },
    listFiles: () => [],
    reportDiagnostic: (diagnostic) => {
      if (diagnostic.category === ERROR) problems.push(problemOf(diagnostic, lambdaSource))
    },
  })
  if (error === null && wasm !== undefined) return await withoutImports(wasm)
  if (problems.length > 0)
    return {
      kind: 'failed',
      problems,
    }
  return {
    kind: 'failed',
    problems: [
      {
        message: error?.message ?? 'the compiler wrote no module',
      },
    ],
  }
}

/**
 * The module, unless it imports something: the library grants a lambda no imports, so such a module
 * could never run. Calling out (Math.random, trace, console) is what adds one.
 */
async function withoutImports(wasm: Uint8Array<ArrayBuffer>): Promise<LambdaBuild> {
  const imports = WebAssembly.Module.imports(await WebAssembly.compile(wasm))
  if (imports.length === 0)
    return {
      kind: 'built',
      wasm,
    }
  return {
    kind: 'failed',
    problems: imports.map((needed) => ({
      message: `it needs ${needed.module}.${needed.name} from outside, which a lambda can't have: remove what calls out`,
    })),
  }
}

/** A compiler error as the editor shows it: marked in the lambda's code when it's there. */
function problemOf(diagnostic: DiagnosticMessage, lambdaSource: string): BuildProblem {
  const range = diagnostic.range
  if (range === null)
    return {
      message: diagnostic.message,
    }
  // elsewhere means in the glue or the API, which only breaks when calculate's signature is wrong
  if (range.source.normalizedPath !== LAMBDA) {
    return {
      message: `${diagnostic.message} (${SIGNATURE_HINT})`,
    }
  }
  return {
    message: diagnostic.message,
    range: rangeOf(lambdaSource, range.start, range.end),
  }
}

function rangeOf(text: string, start: number, end: number): SourceRange {
  const from = positionOf(text, start)
  const to = positionOf(text, end)
  return {
    startLine: from.line,
    startColumn: from.column,
    endLine: to.line,
    endColumn: to.column,
  }
}

/** Line and column, counted from 1, of the character at `offset`. */
function positionOf(
  text: string,
  offset: number,
): {
  line: number
  column: number
} {
  const before = text.slice(0, offset)
  return {
    line: before.split('\n').length,
    column: offset - before.lastIndexOf('\n'),
  }
}
