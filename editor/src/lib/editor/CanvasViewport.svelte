<script lang="ts">
import { select } from 'd3-selection'
import { type ZoomBehavior, type ZoomTransform, zoom as zoomBehavior, zoomIdentity } from 'd3-zoom'
import { type Snippet, untrack } from 'svelte'
import Button from '$lib/ui/Button.svelte'
import { providePopupZoom } from '$lib/ui/popupZoom'
import { clampedView } from './clampedView'
import { CLICK_SLOP } from './clickSlop'
import { REVEAL } from './revealBlock'
import { revealShift } from './revealShift'

// The window onto a canvas, panned and zoomed by d3-zoom. The wheel (or a trackpad pinch) zooms
// around the cursor; dragging the empty background, by mouse or by touch, pans; two fingers pinch.
// Elements marked data-pan-surface count as background: a press anywhere else belongs to what is
// there (a card, a pipe, a field). The canvas can't be panned past its own edges, as with scrolling.
// A press released where it started, on anything inside, is a plain click: not a pan or a drag.
type Props = {
  /** The canvas's own size, in canvas pixels. */
  width: number
  height: number
  /** 1 draws the canvas at 100%. */
  zoom: number
  /** A plain click inside the canvas, with the element pressed. */
  onplainclick?: (target: Element) => void
  children: Snippet
}
let { width, height, zoom = $bindable(), onplainclick, children }: Props = $props()

const MIN_ZOOM = 0.25
const MAX_ZOOM = 2

// The dropdowns of the cards open at the end of the page, unscaled: they take the zoom from here.
providePopupZoom(() => zoom)

let viewport: HTMLDivElement
let behavior: ZoomBehavior<HTMLDivElement, unknown> | null = null
let view = $state.raw<ZoomTransform>(zoomIdentity)
let panning = $state(false)
// Seen on the way down (capture), before a card or a pipe can take the pointer for a drag.
let press: {
  pointer: number
  x: number
  y: number
  target: Element
} | null = null

const percent = $derived(Math.round(zoom * 100))

$effect(() => {
  const panZoom = zoomBehavior<HTMLDivElement, unknown>()
    .scaleExtent([
      MIN_ZOOM,
      MAX_ZOOM,
    ])
    // d3-zoom docs: https://d3js.org/d3-zoom "If the filter returns falsey, the initiating event is
    // ignored and no zoom gestures are started." The wheel zooms anywhere; a press pans only from
    // the background, so dropdowns, fields and text inside cards keep the pointer.
    .filter(
      (event) =>
        event.type === 'wheel' || (!event.ctrlKey && !event.button && isBackground(event.target)),
    )
    .clickDistance(CLICK_SLOP)
    .constrain(clampedView)
    .on('start', (event) => {
      const by = event.sourceEvent?.type
      panning = by === 'mousedown' || by === 'touchstart'
    })
    .on('zoom', (event) => {
      view = event.transform
      zoom = event.transform.k
    })
    .on('end', () => {
      panning = false
    })
  // d3-zoom docs: https://d3js.org/d3-zoom "To disable double-click and double-tap transitions, you
  // can remove the zoom behavior's dblclick event listener". Zooming stays with the wheel, a pinch
  // and the readout.
  const panned = select(viewport).call(panZoom).on('dblclick.zoom', null)
  // d3-zoom starts every window at 100%; this one opens at the zoom it was given.
  panZoom.transform(panned, zoomIdentity.scale(untrack(() => zoom)))
  behavior = panZoom
  viewport.addEventListener(REVEAL, revealTarget)
  viewport.addEventListener('focusin', revealTarget)
  viewport.addEventListener('scroll', unscroll)
  return () => {
    panned.on('.zoom', null)
    viewport.removeEventListener(REVEAL, revealTarget)
    viewport.removeEventListener('focusin', revealTarget)
    viewport.removeEventListener('scroll', unscroll)
    behavior = null
  }
})

// The canvas grows and shrinks with its cards, and the view stays within it, as a scroll position
// would: d3-zoom applies the limit as it pans.
$effect(() => {
  behavior?.translateExtent([
    [
      0,
      0,
    ],
    [
      width,
      height,
    ],
  ])
  if (behavior !== null) behavior.translateBy(select(viewport), 0, 0)
})

function resetZoom() {
  behavior?.scaleTo(select(viewport), 1, [
    viewport.clientWidth / 2,
    viewport.clientHeight / 2,
  ])
}

// A card asked for, or an element focused by keyboard, comes into view by moving the canvas.
function revealTarget(event: Event) {
  if (behavior === null || !(event.target instanceof Element)) return
  const shift = revealShift(event.target.getBoundingClientRect(), viewport.getBoundingClientRect())
  if (shift.x !== 0 || shift.y !== 0)
    behavior.translateBy(select(viewport), shift.x / view.k, shift.y / view.k)
}

// The browser scrolls this window itself to show something it focuses or finds; that would slide
// the canvas out from under its pan, so the scroll is turned into a pan instead.
function unscroll() {
  const { scrollLeft, scrollTop } = viewport
  if (scrollLeft === 0 && scrollTop === 0) return
  viewport.scrollLeft = 0
  viewport.scrollTop = 0
  behavior?.translateBy(select(viewport), -scrollLeft / view.k, -scrollTop / view.k)
}

function notePress(event: PointerEvent) {
  press =
    event.button === 0 && event.target instanceof Element
      ? {
          pointer: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          target: event.target,
        }
      : null
}

function endPress(event: PointerEvent) {
  const pressed = press
  press = null
  if (pressed === null || event.pointerId !== pressed.pointer) return
  if (Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) >= CLICK_SLOP) return
  onplainclick?.(pressed.target)
}

function isBackground(target: EventTarget | null): boolean {
  return target instanceof Element && target.hasAttribute('data-pan-surface')
}
</script>

<div class="tools">
  <span class="hint">Scroll to zoom, drag the background to pan</span>
  <Button
    type="button"
    variant="secondary"
    aria-label="Zoom {percent}%: reset to 100%"
    title="Reset to 100%"
    onclick={resetZoom}
  >
    {percent}%
  </Button>
</div>

<div
  class="viewport"
  class:panning
  role="region"
  aria-label="Canvas"
  bind:this={viewport}
  data-pan-surface
  onpointerdowncapture={notePress}
  onpointerupcapture={endPress}
>
  <div
    class="content"
    data-pan-surface
    style:transform="translate({view.x}px, {view.y}px) scale({view.k})"
  >
    {@render children()}
  </div>
</div>

<style>
  /* Edge to edge: borders above and below only, the zoom readout in a strip along the top. */
  .tools {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    justify-content: flex-end;
    padding: 0.35rem 16px;
    border-top: 1px solid var(--border);
  }
  .hint {
    font-size: 13px;
    color: var(--text);
  }
  .tools :global(.ui-btn) {
    flex: none;
    min-width: 4.5rem;
    padding: 0.25rem 0.7rem;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  /* A fixed height, so the canvas under the cursor doesn't move as it zooms. Touch pans and pinches
     the canvas here rather than scrolling the page. */
  .viewport {
    position: relative;
    overflow: hidden;
    height: 78vh;
    border-block: 1px solid var(--border);
    touch-action: none;
  }
  /* Cards set their own cursor, so only the background shows the hand. */
  .viewport,
  .viewport :global([data-pan-surface]) {
    cursor: grab;
  }
  .viewport.panning,
  .viewport.panning :global(*) {
    cursor: grabbing;
  }
  .content {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
  }
</style>
