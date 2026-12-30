import type { Box, CanvasPoint } from './canvasBox'
import { CARD } from './cardGeometry'

/** A card's place and size on its canvas. */
export type CardRect = CanvasPoint & Box

const START = CARD.grid * 2

/**
 * Where a new card of [size] goes on a canvas holding [cards]: the left-most gap in the top row
 * that keeps CARD.margin from every card, or else past the last card in that row. Only the cards
 * reaching into the row count, sorted once, so it stays O(n log n).
 */
export function freeSpot(cards: CardRect[], size: Box): CanvasPoint {
  const row = cards
    .filter(
      (card) =>
        card.y < START + size.height + CARD.margin && card.y + card.height + CARD.margin > START,
    )
    .sort((a, b) => a.x - b.x)
  let x = START
  for (const card of row) {
    if (card.x - CARD.margin >= x + size.width) break
    x = Math.max(x, card.x + card.width + CARD.margin)
  }
  return {
    x: Math.ceil(x / CARD.grid) * CARD.grid,
    y: START,
  }
}
