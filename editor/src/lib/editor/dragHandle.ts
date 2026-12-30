import { drag } from 'd3-drag'
import { select } from 'd3-selection'
import type { Attachment } from 'svelte/attachments'
import { CLICK_SLOP } from './clickSlop'

/** What a drag does: [begin] as the press lands, [move] with how far the pointer has gone since, in screen pixels. */
export type DragMoves = {
  begin: () => void
  move: (dx: number, dy: number) => void
}

/**
 * Makes an element a handle that drags, by mouse or by touch. A press that moves less than
 * CLICK_SLOP stays a click and moves nothing; a press on text being edited is left to the text.
 */
export function dragHandle(moves: DragMoves): Attachment<HTMLElement> {
  return (element) => {
    let from: {
      x: number
      y: number
      moved: boolean
    } | null = null
    const behavior = drag<HTMLElement, unknown>()
      .filter(
        (event) =>
          !event.ctrlKey &&
          !event.button &&
          !(event.target instanceof Element && event.target.closest('[contenteditable]')),
      )
      // d3-drag docs: https://d3js.org/d3-drag "The container of a drag gesture determines the
      // coordinate system of subsequent drag events". The page, not the parent: a card moves under
      // the pointer while it is dragged.
      .container(() => document.documentElement)
      // d3-drag docs: https://d3js.org/d3-drag "sets the maximum distance that the mouse can move
      // between mousedown and mouseup": a press within it keeps its click.
      .clickDistance(CLICK_SLOP)
      .on('start', (event) => {
        from = {
          x: event.x,
          y: event.y,
          moved: false,
        }
        moves.begin()
      })
      .on('drag', (event) => {
        if (from === null) return
        const dx = event.x - from.x
        const dy = event.y - from.y
        if (!from.moved && Math.hypot(dx, dy) < CLICK_SLOP) return
        from.moved = true
        moves.move(dx, dy)
      })
      .on('end', () => {
        from = null
      })
    const handle = select(element).call(behavior)
    return () => {
      handle.on('.drag', null)
    }
  }
}
