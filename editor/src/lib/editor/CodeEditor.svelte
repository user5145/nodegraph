<script lang="ts">
import type { BuildProblem } from '$lib/lambda/buildProblem'
import type * as Monaco from 'monaco-editor/editor/editor.api'
import { onMount } from 'svelte'
import { loadedMonaco } from './loadedMonaco'

// A code editor for a lambda's AssemblyScript: Monaco, loaded when it first opens, with TypeScript's
// highlighting. The compiler's problems are marked in the code, and it follows the page between
// light and dark.
type Props = {
  value: string
  problems: BuildProblem[]
  /** What screen readers call the editor. */
  label: string
}
let { value = $bindable(), problems, label }: Props = $props()

const MARKER_OWNER = 'lambda-build'
const DARK = '(prefers-color-scheme: dark)'

let host: HTMLDivElement
let monaco: typeof Monaco | undefined = $state()
let editor: Monaco.editor.IStandaloneCodeEditor | undefined = $state()

onMount(() => {
  let closed = false
  const scheme = matchMedia(DARK)
  const followScheme = () => monaco?.editor.setTheme(themeOf(scheme))
  scheme.addEventListener('change', followScheme)
  loadedMonaco().then((loaded) => {
    if (closed) return
    monaco = loaded
    editor = loaded.editor.create(host, {
      value,
      language: 'typescript',
      theme: themeOf(scheme),
      ariaLabel: label,
      automaticLayout: true,
      minimap: {
        enabled: false,
      },
      scrollBeyondLastLine: false,
      fontSize: 13,
      tabSize: 2,
    })
    editor.onDidChangeModelContent(() => {
      value = editor?.getValue() ?? value
    })
  })
  return () => {
    closed = true
    scheme.removeEventListener('change', followScheme)
    editor?.dispose()
  }
})

// Marks every problem that has a place in the code; the rest are listed beside the editor.
$effect(() => {
  const model = editor?.getModel()
  if (!monaco || !model) return
  const severity = monaco.MarkerSeverity.Error
  const markers = problems.flatMap(({ message, range }) =>
    range
      ? [
          {
            severity,
            message,
            startLineNumber: range.startLine,
            startColumn: range.startColumn,
            endLineNumber: range.endLine,
            endColumn: range.endColumn,
          },
        ]
      : [],
  )
  monaco.editor.setModelMarkers(model, MARKER_OWNER, markers)
})

function themeOf(scheme: MediaQueryList): string {
  return scheme.matches ? 'vs-dark' : 'vs'
}
</script>

<div class="code" bind:this={host} aria-busy={editor === undefined}>
  {#if editor === undefined}
    <p class="loading">Loading the code editor…</p>
  {/if}
</div>

<style>
  .code {
    height: 22rem;
    border: 1px solid var(--border);
    border-radius: 8px;
    overflow: hidden;
  }
  .loading {
    margin: 0;
    padding: 0.75rem;
    font-size: 0.85rem;
    opacity: 0.7;
  }
</style>
