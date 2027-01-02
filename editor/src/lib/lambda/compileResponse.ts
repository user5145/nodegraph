import type { LambdaBuild } from './lambdaBuild'

/** The compile worker's answer to the request with the same `id`. */
export type CompileResponse = {
  id: number
  build: LambdaBuild
}
