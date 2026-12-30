<script lang="ts">
import { Dialog } from 'bits-ui'
import type { Snippet } from 'svelte'

// The app's modal primitive: a thin wrapper over bits-ui's headless Dialog. A raw <dialog> is
// banned outside src/lib/ui/ (scripts/check-html-elements.js) precisely so modals go through
// this — bits-ui brings the focus trap, escape-to-close, scroll lock and aria wiring that a
// hand-rolled one always ends up missing.
//
// Portalled to the body, so a dialog opened from inside a transformed or overflow-hidden
// container still covers the viewport instead of being clipped by its parent.

type Props = Omit<Dialog.RootProps, 'children'> & {
  /**
   * REQUIRED, and deliberately not optional: bits-ui labels the dialog from its Title for screen
   * readers, and a modal with no accessible name is a modal nobody can navigate. Pass
   * `titleHidden` if it shouldn't be seen — it is still announced.
   */
  title: string
  titleHidden?: boolean
  description?: string
  /** Optional in-place opener. Omit it and drive the dialog with `bind:open` instead. */
  trigger?: Snippet
  /** The body. */
  children?: Snippet
  /** Actions row, pinned to the bottom of the panel. */
  footer?: Snippet
  class?: string
}
let {
  open = $bindable(false),
  title,
  titleHidden = false,
  description,
  trigger,
  children,
  footer,
  class: className,
  ...rest
}: Props = $props()
</script>

<Dialog.Root bind:open {...rest}>
  {#if trigger}
    <Dialog.Trigger class="ui-dialog__trigger">
      {@render trigger()}
    </Dialog.Trigger>
  {/if}

  <Dialog.Portal>
    <Dialog.Overlay class="ui-dialog__overlay" />
    <Dialog.Content class={`ui-dialog__panel ${className ?? ''}`}>
      <Dialog.Title class={titleHidden ? 'ui-dialog__title ui-dialog__title--hidden' : 'ui-dialog__title'}>
        {title}
      </Dialog.Title>

      {#if description}
        <Dialog.Description class="ui-dialog__description">{description}</Dialog.Description>
      {/if}

      {#if children}
        <div class="ui-dialog__body">{@render children()}</div>
      {/if}

      {#if footer}
        <div class="ui-dialog__footer">{@render footer()}</div>
      {/if}

      <Dialog.Close class="ui-dialog__close" aria-label="Close">×</Dialog.Close>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<style>
  /* Global, not scoped: bits-ui renders the real elements inside ITS components — and these are
     portalled out of this component's DOM entirely, so a scoped rule could never reach them. */
  :global(.ui-dialog__trigger) {
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    padding: 0;
    cursor: pointer;
  }

  :global(.ui-dialog__overlay) {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgb(0 0 0 / 0.5);
  }

  :global(.ui-dialog__panel) {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 101;
    width: min(32rem, calc(100vw - 2rem));
    /* Tall content scrolls inside the panel rather than pushing it off screen. */
    max-height: calc(100vh - 4rem);
    overflow-y: auto;
    padding: 1.25rem;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--bg);
    color: var(--text);
    box-shadow: var(--shadow);
  }

  :global(.ui-dialog__title) {
    margin: 0 2rem 0.35rem 0; /* room for the close button */
    font-size: 1.1rem;
    font-weight: 600;
    color: var(--heading);
  }

  /* Announced but not shown — still gives the dialog its accessible name. */
  :global(.ui-dialog__title--hidden) {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  :global(.ui-dialog__description) {
    margin: 0 0 0.75rem;
    font-size: 0.9rem;
    opacity: 0.8;
  }

  :global(.ui-dialog__footer) {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
    margin-top: 1rem;
  }

  :global(.ui-dialog__close) {
    position: absolute;
    top: 0.6rem;
    right: 0.75rem;
    border: none;
    background: none;
    color: inherit;
    font-size: 1.4rem;
    line-height: 1;
    cursor: pointer;
    opacity: 0.6;
  }

  :global(.ui-dialog__close:hover) {
    opacity: 1;
  }
</style>