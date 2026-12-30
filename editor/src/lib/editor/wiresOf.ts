import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import { edgeRowsOf } from './edgeRowsOf'
import { inputRowsOf } from './inputRowsOf'
import { isLoop } from './isLoop'
import { outputRowsOf } from './outputRowsOf'

/**
 * A pipe inside one canvas. It leaves block [from] by its header dot ([output] -1) or by a loop's
 * output row [output], and arrives at row [row] of block [to], or at row [row] of the inner edge
 * when [to] is ''.
 */
export type Wire = {
  from: string
  output: number
  to: string
  row: number
}

type Source = {
  from: string
  output: number
}

/**
 * The pipes of one canvas, inside [loop] when it is a loop's canvas. A row reading a block's name,
 * or a loop's `loop.output`, is a pipe; rows reading values from outside the canvas show their id
 * instead.
 */
export function wiresOf(nodes: AlgorithmBlock[], loop: BlockKind | null): Wire[] {
  const sources = sourcesOf(nodes)
  const pipeTo = (to: string, row: number, id: string): Wire[] => {
    const source = sources.get(id)
    return source === undefined || source.from === to
      ? []
      : [
          {
            ...source,
            to,
            row,
          },
        ]
  }
  const toBlocks = nodes.flatMap((node) =>
    inputRowsOf(node).flatMap((input, row) => pipeTo(node.name.id, row, input.id)),
  )
  const toEdge = (loop === null ? [] : edgeRowsOf(loop)).flatMap((edgeRow, row) =>
    edgeRow.kind === 'port' ? pipeTo('', row, edgeRow.id) : [],
  )
  return [
    ...toBlocks,
    ...toEdge,
  ]
}

/** Every id a pipe can carry on this canvas, with the block and output it leaves from. */
function sourcesOf(nodes: AlgorithmBlock[]): Map<string, Source> {
  const sources = new Map<string, Source>()
  for (const node of nodes) {
    // A constant arrives in the row holding it, not by pipe.
    if (node.type.kind === 'Constant') continue
    const outputs = outputRowsOf(node)
    if (!isLoop(node.type))
      sources.set(node.name.id, {
        from: node.name.id,
        output: -1,
      })
    outputs.forEach((id, output) => {
      sources.set(id, {
        from: node.name.id,
        output,
      })
    })
  }
  return sources
}
