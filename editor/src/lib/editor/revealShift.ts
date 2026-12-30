/** A box on screen, by its edges in screen pixels, as getBoundingClientRect gives it. */
type Edges = {
  left: number
  top: number
  right: number
  bottom: number
}

/** Room left between a revealed box and the window's edge. */
const MARGIN = 16

/**
 * How far to move the canvas, in screen pixels, to bring [target] into [view] the shortest way, as
 * scrollIntoView with 'nearest' would: not at all when it is in view already; a target bigger than
 * the view lines up its top-left.
 */
export function revealShift(
  target: Edges,
  view: Edges,
): {
  x: number
  y: number
} {
  return {
    x: shiftAlong(target.left, target.right, view.left, view.right),
    y: shiftAlong(target.top, target.bottom, view.top, view.bottom),
  }
}

function shiftAlong(start: number, end: number, viewStart: number, viewEnd: number): number {
  if (start >= viewStart && end <= viewEnd) return 0
  if (start < viewStart || end - start > viewEnd - viewStart - 2 * MARGIN)
    return viewStart + MARGIN - start
  return viewEnd - MARGIN - end
}
