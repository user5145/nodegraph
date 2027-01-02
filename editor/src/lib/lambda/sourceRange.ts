/** A stretch of a lambda's code, in lines and columns counted from 1, as the code editor marks it. */
export type SourceRange = {
  startLine: number
  startColumn: number
  endLine: number
  endColumn: number
}
