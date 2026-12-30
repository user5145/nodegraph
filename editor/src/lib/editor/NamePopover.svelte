<script lang="ts">
import type { Snippet } from 'svelte'
import Popover from '$lib/ui/Popover.svelte'

// The popup that renames something a card shows, and sets its unit when it has one: the constant of
// an input row, or a loop's input, variable or output. A name is checked as it is typed and taken
// on change or Enter. [fields] go between the name and the unit, [children] at the end.
type Props = {
  open?: boolean
  /** Names the popup for screen readers. */
  label: string
  name: string
  /** Why it can't take [name]; '' when it can. */
  nameProblem: (name: string) => string
  onrename: (name: string) => void
  /** With [onunit], the popup sets the unit too. */
  unit?: string
  onunit?: (unit: string) => void
  /** The problems that name it. */
  problems?: string[]
  trigger: Snippet<
    [
      Record<string, unknown>,
    ]
  >
  fields?: Snippet
  children?: Snippet
}
let {
  open = $bindable(false),
  label,
  name,
  nameProblem,
  onrename,
  unit = '',
  onunit,
  problems = [],
  trigger,
  fields,
  children,
}: Props = $props()

const uid = $props.id()
// The name being typed, checked as it is typed; null until the popup's name is edited.
let draft = $state<string | null>(null)
let nameInput: HTMLInputElement | undefined

const draftProblem = $derived(draft === null ? '' : nameProblem(draft))

// Each opening starts from the stored name, whatever was left typed in the last one.
function setOpen(next: boolean) {
  open = next
  draft = null
}

// Whether the name typed can stand: it is renamed to, or it is the name already.
function commitName(): boolean {
  if (draft === null) return true
  const next = draft
  if (nameProblem(next) !== '') return false
  if (next !== name) onrename(next)
  draft = null
  return true
}

// Enter finishes, without counting on a browser to fire change on it: a name with a problem stays open to say why.
function finishName(event: KeyboardEvent) {
  if (event.key !== 'Enter') return
  event.preventDefault()
  if (commitName()) open = false
}

function finishUnit(event: KeyboardEvent) {
  if (event.key !== 'Enter') return
  event.preventDefault()
  if (event.currentTarget instanceof HTMLInputElement) onunit?.(event.currentTarget.value.trim())
  open = false
}
</script>

<Popover bind:open={() => open, setOpen} {label} {trigger} initialFocus={() => nameInput}>
  <div class="form">
    <label for="{uid}-name">Name</label>
    <input
      id="{uid}-name"
      bind:this={nameInput}
      value={name}
      spellcheck="false"
      autocomplete="off"
      aria-invalid={draftProblem !== ''}
      aria-describedby={draftProblem === '' ? undefined : `${uid}-name-problem`}
      oninput={(event) => (draft = event.currentTarget.value.trim())}
      onchange={commitName}
      onkeydown={finishName}
    />
    {#if draftProblem !== ''}
      <p class="problem wide" id="{uid}-name-problem">{draftProblem}</p>
    {/if}
    {@render fields?.()}
    {#if onunit}
      <label for="{uid}-unit">Unit</label>
      <input
        id="{uid}-unit"
        value={unit}
        autocomplete="off"
        onchange={(event) => onunit(event.currentTarget.value.trim())}
        onkeydown={finishUnit}
      />
    {/if}
    {#each problems as problem, index (index)}
      <p class="problem wide">{problem}</p>
    {/each}
    {@render children?.()}
  </div>
</Popover>

<style>
  .form {
    display: grid;
    grid-template-columns: auto 180px;
    gap: 6px 8px;
    align-items: center;
    font-size: 12px;
  }
  .form input {
    box-sizing: border-box;
    width: 100%;
    height: 28px;
    padding: 0 6px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--bg);
    color: var(--text-h);
    font: inherit;
  }
  .form input[aria-invalid='true'] {
    border-color: #c0392b;
  }
  .wide {
    grid-column: 1 / -1;
  }
  .problem {
    margin: 0;
    color: #c0392b;
  }
</style>
