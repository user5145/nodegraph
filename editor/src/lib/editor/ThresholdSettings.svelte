<script lang="ts">
import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import NumberField from './NumberField.svelte'

// A threshold's settings: when the compared input is above the value, the block passes on its
// second input, otherwise its third.
type Props = {
  block: AlgorithmBlock
}
let { block = $bindable() }: Props = $props()

const threshold = $derived(block.type.kind === 'Threshold' ? block.type : undefined)
</script>

{#if threshold}
  <div class="fields">
    <label>
      <span>Above</span>
      <NumberField
        value={threshold.value}
        label="Threshold value"
        onchange={(value) => {
          if (value !== null) threshold.value = value
        }}
      />
    </label>
    <label>
      <span>Unit</span>
      <input value={threshold.unitLabel} aria-label="Threshold unit" onchange={(event) => (threshold.unitLabel = event.currentTarget.value)} />
    </label>
  </div>
{/if}

<style>
  .fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  label span {
    display: block;
    font-size: 11px;
    color: var(--text);
  }
  input {
    width: 100%;
    height: 28px;
    padding: 0 6px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--bg);
    color: var(--text-h);
    font: inherit;
    font-size: 13px;
  }
</style>
