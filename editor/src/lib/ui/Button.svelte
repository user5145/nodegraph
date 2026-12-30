<script lang="ts">
import { Button } from 'bits-ui'
import type { Snippet } from 'svelte'
import type { HTMLButtonAttributes } from 'svelte/elements'

// The app's button primitive: wraps bits-ui's headless Button so pages never use a raw
// <button> (enforced by scripts/check-html-elements.js, which allowlists src/lib/ui/).
// bits-ui gives us the behavior (disabled/anchor/a11y); the styling lives here.
type Props = HTMLButtonAttributes & {
  variant?: 'primary' | 'secondary'
  children?: Snippet
}
let { variant = 'primary', class: className, children, ...rest }: Props = $props()
</script>

<!-- Styles are applied via a global class, not scoped rules: bits-ui renders the actual
     <button> inside ITS component, so a scoped `button {}` here would never reach it. -->
<Button.Root class={`ui-btn ui-btn--${variant} ${className ?? ''}`} {...rest}>
  {@render children?.()}
</Button.Root>

<style>
  :global(.ui-btn) {
    padding: 0.55rem 1.2rem;
    border: 1px solid var(--accent-border);
    border-radius: 8px;
    background: var(--accent-bg);
    color: var(--text-h);
    font: inherit;
    cursor: pointer;
  }

  :global(.ui-btn:disabled),
  :global(.ui-btn[aria-disabled='true']) {
    opacity: 0.45;
    cursor: not-allowed;
  }

  /* Quieter, used side-by-side with a primary action. */
  :global(.ui-btn--secondary) {
    flex: 1;
    background: transparent;
    border-color: var(--border);
  }
</style>
