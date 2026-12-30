import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { canvasesAlong } from './canvasesAlong'
import { isLoop } from './isLoop'
import { rewireCanvas } from './rewireCanvas'

/**
 * Renames input [from] of the loop [loopName], on the canvas at [path], to [to]: what reads it inside
 * the loop reads the new name. Only the loop's own canvas sees its inputs, so a nested loop's
 * canvas keeps its reads; what the nested loop itself reads from this canvas, such as its own
 * inputs, follows.
 */
export function renameLoopInput(
  nodes: AlgorithmBlock[],
  path: string[],
  loopName: string,
  from: string,
  to: string,
) {
  const levels = canvasesAlong(nodes, path)
  if (levels.length !== path.length + 1) return
  const loop = levels[levels.length - 1].nodes.find((node) => node.name.id === loopName)
  const kind = loop?.type
  if (loop === undefined || !isLoop(kind)) return
  const input = kind.inputs.find((candidate) => candidate.id.id === from)
  if (input === undefined) return
  input.id = {
    id: to,
  }
  rewireCanvas(kind.nodes, loop, (id) => (id === from ? to : id))
}
