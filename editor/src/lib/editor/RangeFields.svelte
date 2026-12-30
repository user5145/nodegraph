<script lang="ts">
import type { LoopRange } from '$lib/editor/algorithmDefinition'

// A loop range's name and unit: the value it steps through. Where it starts, ends and how far it steps
// are the loop card's `from`, `to` and `every` rows, read around the loop like its inputs.
type Props = {
  range: LoopRange
  caption: string
}
let { range = $bindable(), caption }: Props = $props()
</script>

<fieldset>
  <legend>{caption}</legend>
  <label>
    <span>Value</span>
    <input value={range.id.id} aria-label="{caption}: value name" spellcheck="false" onchange={(event) => (range.id = { id: event.currentTarget.value.trim() })} />
  </label>
  <label>
    <span>Unit</span>
    <input value={range.unitLabel} aria-label="{caption}: unit" onchange={(event) => (range.unitLabel = event.currentTarget.value)} />
  </label>
</fieldset>

<style>
  fieldset {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    margin: 0 0 8px;
    padding: 6px 8px 8px;
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  legend {
    font-size: 12px;
    color: var(--text-h);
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
