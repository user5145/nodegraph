<script lang="ts">
import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import Button from '$lib/ui/Button.svelte'
import Popover from '$lib/ui/Popover.svelte'
import ArithmeticSettings from './ArithmeticSettings.svelte'
import CodeSettings from './CodeSettings.svelte'
import LoopSettings from './LoopSettings.svelte'
import TableSettings from './TableSettings.svelte'
import ThresholdSettings from './ThresholdSettings.svelte'

// A block's Settings button, on the bottom line of its card, and the settings it opens in a popup
// under the card: over the canvas, so no card changes size or place. A lambda's and a code block's
// open in a dialog instead, their code needing room. A constant, a repeat loop and a variable change
// have none: all they hold is on their card.
type Props = {
  block: AlgorithmBlock
  /** The card the popup opens under. */
  card: HTMLElement | undefined
}
let { block = $bindable(), card }: Props = $props()

const kind = $derived(block.type.kind)
const WITHOUT_SETTINGS: readonly string[] = [
  'Constant',
  'RepeatLoop',
  'ChangeVariable',
]
</script>

{#if kind === 'HostDynamicBlock' || kind === 'WasmDynamicBlock'}
  <CodeSettings bind:block />
{:else if !WITHOUT_SETTINGS.includes(kind)}
  <Popover label="{block.name} settings" anchor={card}>
    {#snippet trigger(props)}
      <Button {...props} type="button" variant="secondary">Settings</Button>
    {/snippet}
    <div class="settings">
      {#if kind === 'Threshold'}
        <ThresholdSettings bind:block />
      {:else if kind === 'Sum' || kind === 'Multiply' || kind === 'Divide'}
        <ArithmeticSettings bind:block />
      {:else if kind === 'Axes'}
        <TableSettings bind:block />
      {:else}
        <LoopSettings bind:block />
      {/if}
    </div>
  </Popover>
{/if}

<style>
  /* The width the forms are laid out for: a table's points and curve need it. */
  .settings {
    width: 456px;
  }
  .settings :global(.ui-btn) {
    flex: none;
    padding: 0.25rem 0.7rem;
    font-size: 13px;
  }
</style>
