<script lang="ts">
import type { NewBlockKind } from './newBlock'

// A block kind's icon: a light line drawing on an accent tile. Decorative: the label beside it
// names the kind.
type Props = {
  kind: NewBlockKind
}
let { kind }: Props = $props()
</script>

<span class="tile" aria-hidden="true">
  <svg viewBox="0 0 24 24" width="20" height="20">
    {#if kind === 'Threshold'}
      <!-- one way in, two ways out -->
      <path d="M3 12h6l5-6h7M9 12l5 6h7" />
      <circle cx="9" cy="12" r="1.6" />
    {:else if kind === 'Axes'}
      <!-- a curve through points on axes -->
      <path d="M4 3v17h17" />
      <path d="M6 17c3 0 4-3 6-6s4-5 8-5" />
      <circle cx="12" cy="11" r="1.4" />
    {:else if kind === 'Sum'}
      <!-- a sigma -->
      <path d="M17 5H7l6 7-6 7h10" />
    {:else if kind === 'Multiply'}
      <!-- a times sign -->
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    {:else if kind === 'Divide'}
      <!-- a division sign -->
      <path d="M5 12h14" />
      <circle cx="12" cy="6.5" r="1.4" />
      <circle cx="12" cy="17.5" r="1.4" />
    {:else if kind === 'HostDynamicBlock'}
      <path d="M6 20l6-10M8 4h2.5L18 20" />
    {:else if kind === 'WasmDynamicBlock'}
      <!-- angle brackets around a slash: code -->
      <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />
    {:else if kind === 'RepeatLoop'}
      <!-- round and round -->
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
      <path d="M18 3v4h-4" />
    {:else if kind === 'ChangeVariable'}
      <!-- a value going into a variable -->
      <path d="M3 12h9M9 8l4 4-4 4" />
      <rect x="15" y="6" width="6" height="12" rx="1.5" />
    {:else}
      <!-- searching -->
      <circle cx="10" cy="10" r="6" />
      <path d="M14.5 14.5L20 20M8 10h4M10 8v4" />
    {/if}
  </svg>
</span>

<style>
  .tile {
    display: grid;
    flex: none;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 7px;
    background: var(--accent);
    color: #fff;
  }
  svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  circle {
    fill: currentColor;
    stroke: none;
  }
  circle[r='6'] {
    fill: none;
    stroke: currentColor;
  }
</style>
