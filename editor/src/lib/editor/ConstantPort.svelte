<script lang="ts">
import { untrack } from 'svelte'
import Button from '$lib/ui/Button.svelte'
import type { ConstantValue } from './constantValue'
import NamePopover from './NamePopover.svelte'
import NumberField from './NumberField.svelte'

// The constant one input row holds. The row shows it as `name = value unit`; clicking that opens a
// popup to edit its name, value and unit, or remove it. In the definition it is a block of the
// canvas (a Constant), but it belongs to this row, so it is never a card.
type Props = {
  constant: ConstantValue
  /** Names the row for screen readers, such as "interest: in 1". */
  label: string
  /** Opens the popup as soon as the row shows it, so a constant just added is named first. */
  startOpen: boolean
  /** The problems that name this constant. */
  problems: string[]
  /** Why the constant can't take [name]; '' when it can. */
  nameProblem: (name: string) => string
  onrename: (name: string) => void
  onchange: (value: number, unitLabel: string) => void
  onremove: () => void
}
let { constant, label, startOpen, problems, nameProblem, onrename, onchange, onremove }: Props =
  $props()

let open = $state(untrack(() => startOpen))

const unit = $derived(constant.unitLabel === '' ? '' : ` ${constant.unitLabel}`)

function remove() {
  open = false
  onremove()
}
</script>

<NamePopover
  bind:open
  label="Constant {constant.name}"
  name={constant.name}
  {nameProblem}
  {onrename}
  unit={constant.unitLabel}
  onunit={(unitLabel) => onchange(constant.value, unitLabel)}
  {problems}
>
  {#snippet trigger(props)}
    <Button
      {...props}
      type="button"
      variant="secondary"
      class="constant {problems.length > 0 ? 'flagged' : ''}"
      aria-label="{label}: constant {constant.name} = {constant.value}{unit}. Edit"
      title="{constant.name} = {constant.value}{unit}"
    >
      <span class="constant-name">{constant.name}</span>
      <span class="constant-value">= {constant.value}{unit}</span>
    </Button>
  {/snippet}

  {#snippet fields()}
    <!-- Not a <label>: the number field names itself. -->
    <span>Value</span>
    <NumberField
      value={constant.value}
      label="{constant.name} value"
      onchange={(value) => value !== null && onchange(value, constant.unitLabel)}
    />
  {/snippet}

  <span class="actions">
    <Button type="button" variant="secondary" aria-label="Remove constant {constant.name}" onclick={remove}>
      ✕ Remove
    </Button>
  </span>
</NamePopover>

<style>
  /* The trigger is bits-ui's <button>, outside this component's scope: reached through a global class. */
  :global(.ui-btn.constant) {
    display: flex;
    flex: 1;
    gap: 4px;
    align-items: center;
    min-width: 0;
    height: 28px;
    padding: 0 8px;
    font-size: 12px;
    text-align: left;
  }
  :global(.ui-btn.constant.flagged) {
    border-color: #c0392b;
  }
  :global(.ui-btn.constant .constant-name) {
    overflow: hidden;
    font-family: var(--mono);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :global(.ui-btn.constant .constant-value) {
    flex: none;
    opacity: 0.75;
  }
  .actions {
    display: flex;
    grid-column: 1 / -1;
    justify-content: flex-end;
  }
</style>
