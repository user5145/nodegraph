import type * as Monaco from 'monaco-editor/editor/editor.api'

let loading: Promise<typeof Monaco> | undefined

/**
 * Monaco with what a lambda's code needs: the core editor, its worker, its editor features (find,
 * suggestions, a problem's message on hover, bracket matching...) and TypeScript's highlighting,
 * since AssemblyScript is written in TypeScript's syntax. Loaded the first time a code editor opens,
 * so nothing else waits for it. No other language, and not TypeScript's own checking: it would mark
 * AssemblyScript's types (f64, usize) as errors, so the compiler's problems are marked instead.
 */
export function loadedMonaco(): Promise<typeof Monaco> {
  loading ??= load()
  return loading
}

async function load(): Promise<typeof Monaco> {
  const [monaco, { default: EditorWorker }] = await Promise.all([
    import('monaco-editor/editor/editor.api'),
    import('monaco-editor/editor/editor.worker?worker'),
  ])
  // monaco-editor docs (esm/vs/editor/editor.api.d.ts, Environment.getWorker): "A web worker factory."
  self.MonacoEnvironment = {
    getWorker: () => new EditorWorker(),
  }
  // the bare editor.api has none of the editor's features; editor.main would add every language too
  await Promise.all([
    import('monaco-editor/features/register.all'),
    import('monaco-editor/languages/definitions/typescript/register'),
  ])
  return monaco
}
