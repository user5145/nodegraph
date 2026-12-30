<script lang="ts">
import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'

// The settings of a sum, product or division: what it does with its inputs, and the unit of its
// result. Its inputs are added on the card, through the spare port below them, and removed with their ✕.
type Props = {
  block: AlgorithmBlock
}
let { block = $bindable() }: Props = $props()

const NOTES = {
  Sum: 'Adds every input, one listed twice counted twice.',
  Multiply: 'Multiplies every input, one listed twice counted twice.',
  Divide: 'Divides the dividend by each divisor in turn. A divisor of 0 rules the candidate out.',
} as const

const arithmetic = $derived(
  block.type.kind === 'Sum' || block.type.kind === 'Multiply' || block.type.kind === 'Divide'
    ? block.type
    : undefined,
)
</script>

{#if arithmetic}
  <p class="note">{NOTES[arithmetic.kind]}</p>
  <div class="fields">
    <label>
      <span>Unit</span>
      <input
        value={arithmetic.unitLabel}
        aria-label="{block.name.id} unit"
        onchange={(event) => (arithmetic.unitLabel = event.currentTarget.value)}
      />
    </label>
  </div>
{/if}

<style>
  .note {
    margin: 6px 0;
    font-size: 11px;
    color: var(--text);
  }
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
