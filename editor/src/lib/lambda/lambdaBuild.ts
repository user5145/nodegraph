import type { BuildProblem } from './buildProblem'

/** What building a lambda gave: its Wasm module, or why there's none. */
export type LambdaBuild =
  | {
      kind: 'built'
      wasm: Uint8Array<ArrayBuffer>
    }
  | {
      kind: 'failed'
      problems: BuildProblem[]
    }
