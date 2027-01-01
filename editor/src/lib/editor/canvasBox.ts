import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { CARD } from './cardGeometry'
import { edgeRowsOf } from './edgeRowsOf'
import { inputRowsOf } from './inputRowsOf'
import { isLoop } from './isLoop'
import { outputRowsOf } from './outputRowsOf'

export type Box = {
  width: number
  height: number
}

export type CanvasPoint = {
  x: number
  y: number
}

/**
 * A canvas's size, with a margin past the furthest card, each of its cards' sizes by block name,
 * and where the inner edge starts on a loop's canvas and how wide it is (null elsewhere).
 */
export type CanvasBox = Box & {
  cards: Record<string, Box>
  edge:
    | (CanvasPoint & {
        width: number
      })
    | null
}

/**
 * Sizes the canvas holding [nodes], inside [loop] when it is a loop's canvas. A loop's card holds its
 * own inner canvas, sized the same way. A card is at least its block's minimum size, and bigger when
 * what it holds needs it; a loop resized past what it holds stretches its inner canvas to fill, its
 * inner edge kept right.
 */
export function canvasBox(nodes: AlgorithmBlock[], loop: AlgorithmBlock | null): CanvasBox {
  const cards: Record<string, Box> = {}
  let width = CARD.width + CARD.margin
  let height = CARD.header + CARD.margin
  for (const node of nodes) {
    // Shown in the row reading it, a constant has no card.
    if (node.type.kind === 'Constant') continue
    const card = cardSize(node)
    cards[node.name] = card
    width = Math.max(width, node.uiPosX + card.width + CARD.margin)
    height = Math.max(height, node.uiPosY + card.height + CARD.margin)
  }
  const edgeRows = loop === null ? [] : edgeRowsOf(loop.type)
  // A search loop's edge holds only labels and pipes; a repeat loop's also holds its stop rules.
  const edgeWidth = loop?.type.kind === 'SearchLoop' ? CARD.searchEdge : CARD.repeatEdge
  const asked = loop === null ? null : roomAskedInside(loop)
  const edgeTop = loop === null ? 0 : edgeTopOf(loop)
  const fullWidth = Math.max(width + (edgeRows.length > 0 ? edgeWidth : 0), asked?.width ?? 0)
  const fullHeight = Math.max(
    height,
    edgeRows.length > 0 ? edgeTop + edgeRows.length * CARD.row + CARD.margin / 2 : 0,
    asked?.height ?? 0,
  )
  return {
    width: fullWidth,
    height: fullHeight,
    cards,
    edge:
      edgeRows.length === 0
        ? null
        : {
            x: fullWidth - edgeWidth,
            y: edgeTop,
            width: edgeWidth,
          },
  }
}

function cardSize(node: AlgorithmBlock): Box {
  const kind = node.type
  if (!isLoop(kind))
    return {
      width: Math.max(CARD.width, node.minWidth),
      height: Math.max(
        CARD.header +
          (inputRowsOf(node).length + outputRowsOf(node).length + controlRowsOf(node)) * CARD.row +
          CARD.footer,
        node.minHeight,
      ),
    }
  // Already stretched to the loop's minimum size, so the card comes out at least that big.
  const inner = canvasBox(kind.nodes, node)
  // Under the header: the input rows and a repeat loop's variables, then the inner canvas beside
  // them. The output rows sit in the top-right corner, over the inner canvas and above its edge.
  const pad = CARD.loopPadding
  return {
    width: CARD.loopInputs + inner.width + 2 * pad,
    height:
      CARD.header +
      Math.max(
        (inputRowsOf(node).length + controlRowsOf(node)) * CARD.row,
        inner.height + 2 * pad,
      ) +
      CARD.footer,
  }
}

/**
 * The rows a card shows besides its ports, as BlockCard draws them: a repeat loop's heading over its
 * variables, a row per variable and one adding a variable; a variable change's row picking a
 * variable to set.
 */
function controlRowsOf(node: AlgorithmBlock): number {
  const kind = node.type
  if (kind.kind === 'RepeatLoop') return Object.keys(kind.variables).length + 2
  return kind.kind === 'ChangeVariable' ? 1 : 0
}

/** The inner canvas size a loop's minimum asks for: what the minimum leaves after its input rows, padding, header and footer. */
function roomAskedInside(loop: AlgorithmBlock): Box {
  const pad = CARD.loopPadding
  return {
    width: loop.minWidth - CARD.loopInputs - 2 * pad,
    height: loop.minHeight - CARD.header - CARD.footer - 2 * pad,
  }
}

// The loop's output rows start right under its header, at the card's top-right corner, while the inner
// canvas starts its padding lower: the edge starts half a margin below the last of them.
function edgeTopOf(loop: AlgorithmBlock): number {
  const belowOutputs = outputRowsOf(loop).length * CARD.row - CARD.loopPadding
  return Math.max(0, belowOutputs) + CARD.margin / 2
}
