/**
 * The block key of the loop whose own card [target] is on: its header, rows, frame or settings.
 * Null on a canvas background or on a block inside a canvas, the loop's own inner canvas included:
 * the nearer of a loop card (data-loop-key) and a canvas (data-pan-surface) decides.
 */
export function loopKeyAt(target: Element): string | null {
  const hit = target.closest<HTMLElement>('[data-loop-key], [data-pan-surface]')
  return hit?.dataset.loopKey ?? null
}
