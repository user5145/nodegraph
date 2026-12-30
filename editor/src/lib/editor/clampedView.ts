import { type ZoomTransform, zoomIdentity } from 'd3-zoom'

/** A box's top-left and bottom-right corners: d3-zoom's extents. */
type Extent = [
  [
    number,
    number,
  ],
  [
    number,
    number,
  ],
]

/**
 * [transform] kept from panning the canvas past its own edges, as scrolling would: [view] is the
 * window onto the canvas, in screen pixels, and [canvas] the canvas, in canvas pixels. A canvas
 * smaller than the window stays at its top-left rather than in the middle, so it doesn't jump as it
 * grows under a card being dragged.
 */
export function clampedView(transform: ZoomTransform, view: Extent, canvas: Extent): ZoomTransform {
  const { k } = transform
  const x = Math.min(
    view[0][0] - canvas[0][0] * k,
    Math.max(view[1][0] - canvas[1][0] * k, transform.x),
  )
  const y = Math.min(
    view[0][1] - canvas[0][1] * k,
    Math.max(view[1][1] - canvas[1][1] * k, transform.y),
  )
  return x === transform.x && y === transform.y ? transform : zoomIdentity.translate(x, y).scale(k)
}
