<script lang="ts">
import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { base64Of } from '$lib/lambda/base64Of'
import { type CodeBlockKind, holdsCode, storeWasmCode, wasmCodeOf } from '$lib/lambda/blockWasmCode'
import type { BuildProblem } from '$lib/lambda/buildProblem'
import type { CodeStatus } from '$lib/lambda/codeStatus'
import { codeStatusOf } from '$lib/lambda/codeStatusOf'
import { compileLambda } from '$lib/lambda/compileLambda'
import { sha256Hex } from '$lib/lambda/sha256Hex'
import { log } from '$lib/log'
import Button from '$lib/ui/Button.svelte'
import Dialog from '$lib/ui/Dialog.svelte'
import CodeEditor from './CodeEditor.svelte'

// The Settings button of a block holding AssemblyScript, and the dialog it opens: a lambda's mock,
// standing in for the host's lambda while the algorithm is tried here, or a code block's own code,
// run every time. Each opening starts from what the block holds; Save builds the code, and only a
// build that works changes the block: its code, the code's SHA-256 and the module, together.
// Cancel leaves the block as it was.
type Props = {
  block: AlgorithmBlock
}
let { block = $bindable() }: Props = $props()

const WORDING: Record<
  CodeBlockKind['kind'],
  {
    name: string
    description: string
  }
> = {
  HostDynamicBlock: {
    name: 'mock code',
    description:
      "AssemblyScript standing in for the host's lambda while you try the algorithm here. calculate gets the block's inputs and the variables it sees, by id.",
  },
  WasmDynamicBlock: {
    name: 'code',
    description:
      "AssemblyScript this block runs, in every run. calculate gets the block's inputs and the variables it sees, by id.",
  },
}
const STATUS_TEXT: Record<CodeStatus, string> = {
  built: 'Built from this code.',
  'not built': 'Not built yet: Save builds it.',
  'out of date': "The module wasn't built from this code: Save builds it.",
}

const holder = $derived(holdsCode(block.type) ? block.type : undefined)

let open = $state(false)
let draft = $state('')
let problems: BuildProblem[] = $state([])
let building = $state(false)
let status: CodeStatus | undefined = $state()

async function startEditing() {
  if (!holder) return
  const code = wasmCodeOf(holder)
  draft = code.source
  problems = []
  status = await codeStatusOf(code)
}

async function save() {
  if (!holder) return
  const source = draft
  building = true
  try {
    const build = await compileLambda(source)
    if (build.kind === 'failed') {
      problems = build.problems
      return
    }
    storeWasmCode(holder, {
      source,
      sourceSha256: await sha256Hex(source),
      wasm: base64Of(build.wasm),
    })
    log.info('lambda', `saved the code of ${block.name}`)
    open = false
  } catch (error) {
    // Web Crypto, behind the SHA-256, exists only on https and localhost pages
    const reason = error instanceof Error ? error.message : String(error)
    log.error('lambda', `couldn't save the code of ${block.name}`, reason)
    problems = [
      {
        message: `It couldn't be saved: ${reason}`,
      },
    ]
  } finally {
    building = false
  }
}

function placeOf({ range }: BuildProblem): string {
  return range ? `Line ${range.startLine}, column ${range.startColumn}: ` : ''
}
</script>

{#if holder}
  {@const wording = WORDING[holder.kind]}
  <Dialog
    bind:open
    onOpenChange={(opening) => {
      if (opening) startEditing()
    }}
    title="{block.name}: {wording.name}"
    description={wording.description}
    class="code-settings"
  >
    {#snippet trigger()}
      <Button type="button" variant="secondary">Settings</Button>
    {/snippet}

    <CodeEditor bind:value={draft} {problems} label="{block.name} {wording.name}" />

    <div class="status" role="status">
      {#if building}
        Building…
      {:else if problems.length > 0}
        It didn't build: {problems.length === 1 ? '1 problem' : `${problems.length} problems`}.
      {:else if status}
        {STATUS_TEXT[status]}
      {/if}
    </div>
    {#if problems.length > 0}
      <div class="problems">
        {#each problems as problem, index (index)}
          <p>{placeOf(problem)}{problem.message}</p>
        {/each}
      </div>
    {/if}

    {#snippet footer()}
      <Button type="button" variant="secondary" onclick={() => (open = false)}>Cancel</Button>
      <Button type="button" disabled={building} onclick={save}>Save</Button>
    {/snippet}
  </Dialog>
{/if}

<style>
  /* The panel is portalled out of this component, so only a global rule reaches it. */
  :global(.ui-dialog__panel.code-settings) {
    width: min(56rem, calc(100vw - 2rem));
  }
  .status {
    margin-top: 0.5rem;
    font-size: 0.85rem;
    opacity: 0.8;
  }
  .problems {
    margin-top: 0.35rem;
    font-family: var(--mono);
    font-size: 0.8rem;
    color: #c0392b;
  }
  .problems p {
    margin: 0.15rem 0;
  }
</style>
