<script lang="ts">
import { type AlgorithmBlock, CompareBy } from '$lib/editor/algorithmDefinition'
import Select from '$lib/ui/Select.svelte'
import RangeFields from './RangeFields.svelte'

// A loop's settings: its range's name and unit, and a search's best-score rule. A repeat loop runs
// its blocks once per range value; a search loop runs them once per candidate and keeps the best
// score. Inputs, variables and outputs are added, renamed and removed on the card and its edge.
type Props = {
  block: AlgorithmBlock
}
let { block = $bindable() }: Props = $props()

const repeat = $derived(block.type.kind === 'RepeatLoop' ? block.type : undefined)
const search = $derived(block.type.kind === 'SearchLoop' ? block.type : undefined)
const ranged = $derived(search?.candidates.kind === 'Ranged' ? search.candidates : undefined)
</script>

{#if repeat}
  <RangeFields bind:range={repeat.range} caption="Runs for each" />
{/if}

{#if search}
  <div class="row">
    <Select
      label="Best candidate"
      options={[
        { value: CompareBy.enum.HigherWins, label: 'Higher score wins' },
        { value: CompareBy.enum.LowerWins, label: 'Lower score wins' },
      ]}
      value={search.compareBy}
      onValueChange={(value) => (search.compareBy = value as CompareBy)}
    />
  </div>
  <p class="heading">The score is piped on the loop's inner edge.</p>
  {#if ranged}
    <RangeFields bind:range={ranged.range} caption="One candidate for each" />
  {/if}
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
