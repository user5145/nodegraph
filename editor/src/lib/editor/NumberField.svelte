<script lang="ts">
// A number input that hands back only finite numbers, when the edit is committed (blur or Enter).
// A nullable one hands back null when emptied; anything else unreadable snaps back to the value.
type Props = {
  value: number | null
  label: string
  nullable?: boolean
  /** Shown while empty; a nullable one says "none" by default. */
  placeholder?: string
  onchange: (value: number | null) => void
}
let {
  value,
  label,
  nullable = false,
  placeholder = nullable ? 'none' : '',
  onchange,
}: Props = $props()

function commit(
  event: Event & {
    currentTarget: HTMLInputElement
  },
) {
  const raw = event.currentTarget.value.trim()
  if (raw === '' && nullable) return onchange(null)
  const number = Number(raw)
  if (raw === '' || !Number.isFinite(number)) {
    event.currentTarget.value = value === null ? '' : String(value)
    return
  }
  onchange(number)
}
</script>

<input
  class="number"
  type="number"
  step="any"
  aria-label={label}
  value={value ?? ''}
  {placeholder}
  onchange={commit}
/>

<style>
  .number {
    width: 100%;
    min-width: 0;
    height: 28px;
    padding: 0 6px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--bg);
    color: var(--text-h);
    font: inherit;
    font-size: 13px;
  }
  .number:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
</style>
