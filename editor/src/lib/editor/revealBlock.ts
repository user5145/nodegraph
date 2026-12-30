/** The DOM event asking the viewport around an element to bring it into view. */
export const REVEAL = 'canvasreveal'

/**
 * Brings the card of the block [key] into view; its card carries data-block-key. The canvas is
 * panned rather than scrolled, so the viewport around the card does the moving.
 */
export function revealBlock(key: string) {
  document.querySelector(`[data-block-key="${CSS.escape(key)}"]`)?.dispatchEvent(
    new CustomEvent(REVEAL, {
      bubbles: true,
    }),
  )
}
