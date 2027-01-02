/** What the page asks the compile worker: build this lambda's AssemblyScript. `id` pairs the answer. */
export type CompileRequest = {
  id: number
  source: string
}
