/**
 * Block card geometry in canvas pixels. Cards are laid out from these numbers and pipes are drawn
 * from them too, so the two always meet.
 */
export const CARD = {
  width: 240,
  /** Name and kind line; a pipe leaves a card from the middle of it. */
  header: 40,
  /** One input row; a pipe arrives at the middle of its row. */
  row: 32,
  /** Settings and delete buttons. */
  footer: 44,
  /** Space around a loop's inner canvas. */
  loopPadding: 16,
  /** Empty space kept right of and below the furthest card. */
  margin: 40,
  /** Dragged moves and resizes snap to this. */
  grid: 10,
  /** Between the background dots of a canvas. */
  dots: 20,
  /** A loop card's left column, its input rows or a repeat loop's variables; its inner canvas starts beside it. */
  loopInputs: 360,
  /** The inner edge of a repeat loop's canvas: its stop rules (with their condition and the number compared with) and outputs. */
  repeatEdge: 300,
  /** The inner edge of a search loop's canvas: its best output and outputs, each a label and a pipe. */
  searchEdge: 220,
} as const
