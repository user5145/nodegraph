<script lang="ts">
import { Select } from 'bits-ui'
import { popupZoomOf } from './popupZoom'

// The app's single-choice dropdown: a thin wrapper over bits-ui's headless Select. A raw <select>
// is banned outside src/lib/ui/ (scripts/check-html-elements.js); bits-ui brings the keyboard
// handling, typeahead and aria wiring. Values are strings, as bits-ui's are.
type Option = {
  value: string
  label: string
  /** Options next to each other with the same group are listed under it as a heading. */
  group?: string
}
type Section = {
  heading: string | undefined
  options: Option[]
}
type Props = {
  options: Option[]
  value?: string
  /** Names the control for screen readers; pass the visible label's text. */
  label: string
  id?: string
  disabled?: boolean
  placeholder?: string
  onValueChange?: (value: string) => void
  class?: string
}
let {
  options,
  value = $bindable(''),
  label,
  id,
  disabled = false,
  placeholder = 'Choose…',
  onValueChange,
  class: className,
}: Props = $props()

const shown = $derived(options.find((option) => option.value === value)?.label ?? placeholder)
const sections = $derived(sectionsOf(options))
const zoom = popupZoomOf()

function sectionsOf(all: Option[]): Section[] {
  const result: Section[] = []
  for (const option of all) {
    const last = result.at(-1)
    if (last !== undefined && last.heading === option.group) last.options.push(option)
    else
      result.push({
        heading: option.group,
        options: [
          option,
        ],
      })
  }
  return result
}
</script>

<Select.Root type="single" bind:value {disabled} items={options} {onValueChange}>
  <Select.Trigger {id} aria-label={label} class={`ui-select ${className ?? ''}`}>
    <span class="ui-select__value">{shown}</span>
    <span class="ui-select__chevron" aria-hidden="true">▾</span>
  </Select.Trigger>
  <Select.Portal>
    <Select.Content class="ui-select__content" sideOffset={4} style="--ui-select-zoom: {zoom()}">
      <Select.Viewport>
        {#each sections as section, index (index)}
          {#if section.heading === undefined}
            {#each section.options as option (option.value)}
              {@render item(option)}
            {/each}
          {:else}
            <Select.Group>
              <Select.GroupHeading class="ui-select__heading">{section.heading}</Select.GroupHeading>
              {#each section.options as option (option.value)}
                {@render item(option)}
              {/each}
            </Select.Group>
          {/if}
        {/each}
      </Select.Viewport>
    </Select.Content>
  </Select.Portal>
</Select.Root>

{#snippet item(option: Option)}
  <Select.Item value={option.value} label={option.label} class="ui-select__item">
    {#snippet children({ selected })}
      <span>{option.label}</span>
      <span class="ui-select__tick" aria-hidden="true">{selected ? '✓' : ''}</span>
    {/snippet}
  </Select.Item>
{/snippet}

<style>
  /* Global: bits-ui renders the trigger and the portalled list inside ITS components, so scoped
     rules here would never reach them (same reason as ui/Button.svelte). */
  :global(.ui-select) {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-width: 10rem;
    min-height: 44px;
    padding: 0 0.75rem;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--bg);
    color: var(--text-h);
    font: inherit;
    font-size: 16px;
    cursor: pointer;
  }
  :global(.ui-select:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  :global(.ui-select[data-disabled]) {
    opacity: 0.45;
    cursor: not-allowed;
  }
  /* Zoomed like the area it opened in (see popupZoom): the trigger's width is already on screen
     scale, so the list's minimum width is set back by the zoom it is about to take. */
  :global(.ui-select__content) {
    z-index: 50;
    zoom: var(--ui-select-zoom, 1);
    min-width: calc(var(--bits-select-anchor-width) / var(--ui-select-zoom, 1));
    max-height: 18rem;
    overflow-y: auto;
    padding: 0.25rem;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--bg);
    box-shadow: var(--shadow);
  }
  :global(.ui-select__item) {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    min-height: 40px;
    align-items: center;
    padding: 0 0.75rem;
    border-radius: 6px;
    color: var(--text-h);
    cursor: pointer;
  }
  :global(.ui-select__item[data-highlighted]) {
    background: var(--accent-bg);
  }
  :global(.ui-select__tick) {
    color: var(--accent);
  }
  :global(.ui-select__heading) {
    padding: 0.5rem 0.75rem 0.25rem;
    font-size: 12px;
    color: var(--text);
  }
</style>
