<script lang="ts">
import { type AlgorithmBlock, CompareBy } from '$lib/editor/algorithmDefinition'
import Select from '$lib/ui/Select.svelte'

// A search loop's settings: which candidate wins. It runs its blocks once per candidate and keeps
// the one whose best output is highest or lowest; the output itself, and the loop's outputs, are
// piped on its inner edge, and its range is read on its card's rows.
type Props = {
  block: AlgorithmBlock
}
let { block = $bindable() }: Props = $props()

const search = $derived(block.type.kind === 'SearchLoop' ? block.type : undefined)
</script>

{#if search}
  <div class="row">
    <Select
      label="Best candidate"
      options={[
        { value: CompareBy.enum.HigherWins, label: 'Highest best output wins' },
        { value: CompareBy.enum.LowerWins, label: 'Lowest best output wins' },
      ]}
      value={search.compareBy}
      onValueChange={(value) => (search.compareBy = value as CompareBy)}
    />
  </div>
  <p class="heading">The best output is piped on the loop's inner edge.</p>
{/if}

<style>
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: end;
    margin-bottom: 8px;
  }
  .heading {
    margin: 10px 0 4px;
    font-size: 12px;
    color: var(--text-h);
  }
</style>
