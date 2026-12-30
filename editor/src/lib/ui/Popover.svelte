<script lang="ts">
import { Popover } from 'bits-ui'
import type { Snippet } from 'svelte'
import { popupZoomOf } from './popupZoom'

// The app's popover: a thin wrapper over bits-ui's headless Popover, which brings focus handling,
// Escape and outside-click closing and the aria wiring. [trigger] renders the button that opens it,
// spreading the props it is given; the content opens beside it at the zoom of the area it opens in.
// Given an [anchor], it opens under that element instead, from its left edge, and never flips over it.
type Props = {
  open?: boolean
  /** Names the popup for screen readers. */
  label: string
  trigger: Snippet<
    [
      Record<string, unknown>,
    ]
  >
  children: Snippet
  /** The field focus goes to when it opens, its text selected; by default the first focusable element. */
  initialFocus?: () => HTMLElement | undefined
  anchor?: HTMLElement
}
let { open = $bindable(false), label, trigger, children, initialFocus, anchor }: Props = $props()

const zoom = popupZoomOf()
// Set by the first focus of an opening, cleared by a real close.
let focusedThisOpening = false

// bits-ui sets its focus handling up again while the popup stays open: right after a click opens it,
// and after a change inside it. Its teardown would send focus back to the trigger, and its setup to the
// first field, wherever the user was: so focus moves once per opening, and stays put while it is open.
function focusOnOpen(event: Event) {
  if (focusedThisOpening) {
    event.preventDefault()
    return
  }
  focusedThisOpening = true
  const field = initialFocus?.()
  if (field === undefined) return
  event.preventDefault()
  field.focus()
  if (field instanceof HTMLInputElement) field.select()
}

// A real close happens with open already false, and focus goes back to the trigger as usual.
function focusOnClose(event: Event) {
  if (open) {
    event.preventDefault()
    return
  }
  focusedThisOpening = false
}
</script>

<Popover.Root bind:open>
  <Popover.Trigger>
    {#snippet child({ props })}
      {@render trigger(props)}
    {/snippet}
  </Popover.Trigger>
  <Popover.Portal>
    <!-- bits-ui docs (floating-layer/types.d.ts): customAnchor "Use an element other than the trigger
         to anchor the content to"; avoidCollisions "When `true`, overrides the `side` and `align`
         options to prevent collisions with the boundary edges." -->
    <Popover.Content
      class="ui-popover"
      aria-label={label}
      sideOffset={4}
      customAnchor={anchor ?? null}
      side="bottom"
      align={anchor === undefined ? 'center' : 'start'}
      avoidCollisions={anchor === undefined}
      onOpenAutoFocus={focusOnOpen}
      onCloseAutoFocus={focusOnClose}
      style="--ui-popover-zoom: {zoom()}"
    >
      {@render children()}
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>

<style>
  /* Global: bits-ui renders the content inside its own component, out of this one's scope. */
  :global(.ui-popover) {
    z-index: 50;
    /* bits-ui renders it at the end of the page, outside the canvas's scale (see popupZoom.ts). */
    zoom: var(--ui-popover-zoom, 1);
    padding: 10px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--bg);
    box-shadow: var(--shadow);
  }
</style>
