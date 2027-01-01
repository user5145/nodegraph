<script lang="ts">
import { BreakCondition, type BreakRule } from '$lib/editor/algorithmDefinition'
import Button from '$lib/ui/Button.svelte'
import Select from '$lib/ui/Select.svelte'
import NumberField from './NumberField.svelte'

// One stop rule on a loop's inner edge, on one row: what it reads, piped from a block inside (the
// row takes the pipe) or picked from the loop's variables, then how it compares, the number it
// compares with, and ✕. The number is a constant inside the loop; a rule comparing with anything
// else shows that id until a number is typed in its place.
type Props = {
  rule: BreakRule
  /** What pipes carry on this canvas: a rule reading one of these shows its pipe. */
  blocks: string[]
  /** The loop's own variables, as `<loop>.<name>`. */
  variables: string[]
  /** Names the rule for screen readers, such as "savings stop rule 1". */
  label: string
  /** The value of the constant the rule compares with; null when it compares with anything else. */
  compared: number | null
  oncompare: (value: number) => void
  onremove: () => void
}
let {
  rule = $bindable(),
  blocks,
  variables,
  label,
  compared,
  oncompare,
  onremove,
}: Props = $props()

const NONE = 'none'
const CONDITIONS = [
  {
    value: BreakCondition.enum.MoreThan,
    label: '>',
  },
  {
    value: BreakCondition.enum.LessThan,
    label: '<',
  },
  {
    value: BreakCondition.enum.AtLeast,
    label: '≥',
  },
  {
    value: BreakCondition.enum.AtMost,
    label: '≤',
  },
  {
    value: BreakCondition.enum.Equals,
    label: '=',
  },
  {
    value: BreakCondition.enum.NotEquals,
    label: '≠',
  },
]

const read = $derived(rule.inputId)
const piped = $derived(blocks.includes(read))
// A read the loop doesn't offer (a typo, or a variable since renamed away) stays visible.
const sources = $derived([
  {
    value: NONE,
    label: 'not connected',
  },
  // Only the loop's own variables are offered, so the loop's name in front would say nothing.
  ...variables.map((variable) => ({
    value: variable,
    label: variable.slice(variable.indexOf('.') + 1),
    group: 'Loop variables',
  })),
  ...(read === '' || variables.includes(read)
    ? []
    : [
        {
          value: read,
          label: read,
          group: 'Not found here',
        },
      ]),
])
</script>

<span class="rule">
  {#if piped}
    <span class="pipe" title="Piped from {read}">← {read}</span>
  {:else}
    <Select
      label="{label}: what it reads"
      class="source"
      options={sources}
      value={read === '' ? NONE : read}
      onValueChange={(value) => (rule.inputId = value === NONE ? '' : value)}
    />
  {/if}
  <Select
    label="{label}: how it compares"
    class="condition"
    options={CONDITIONS}
    value={rule.condition}
    onValueChange={(value) => (rule.condition = value as BreakCondition)}
  />
  <span class="value" title={compared === null && rule.comparedTo !== '' ? `Compares with ${rule.comparedTo}: type a number to compare with it instead` : undefined}>
    <NumberField
      value={compared}
      label="{label}: compared with"
      placeholder={compared === null ? rule.comparedTo : ''}
      onchange={(value) => value !== null && oncompare(value)}
    />
  </span>
  <Button type="button" variant="secondary" aria-label="Remove {label}" title="Remove rule" onclick={onremove}>✕</Button>
</span>

<style>
  .rule {
    display: flex;
    flex: 1;
    gap: 4px;
    align-items: center;
    min-width: 0;
  }
  .pipe,
  .rule :global(.ui-select.source) {
    flex: 1;
    min-width: 0;
  }
  .pipe {
    overflow: hidden;
    height: 24px;
    padding: 0 6px;
    border-radius: 6px;
    background: var(--accent-bg);
    color: var(--text-h);
    font-family: var(--mono);
    font-size: 12px;
    line-height: 24px;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* Sized to the edge's narrow column: the shared Select is a page form's size otherwise. */
  .rule :global(.ui-select) {
    gap: 2px;
    min-width: 0;
    height: 24px;
    min-height: 24px;
    padding: 0 4px;
    border-radius: 6px;
    font-family: var(--mono);
    font-size: 12px;
  }
  .rule :global(.ui-select.condition) {
    flex: none;
    width: 44px;
  }
  .rule :global(.ui-select__value) {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .value {
    flex: none;
    width: 56px;
  }
  .value :global(.number) {
    height: 24px;
    padding: 0 4px;
    font-size: 12px;
  }
  .rule :global(.ui-btn) {
    flex: none;
    height: 24px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 1;
  }
</style>
