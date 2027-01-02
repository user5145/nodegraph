import type { SourceRange } from './sourceRange'

/** Why a lambda didn't build: the compiler's message, and where in the lambda's code when it's there. */
export type BuildProblem = {
  message: string
  range?: SourceRange
}
