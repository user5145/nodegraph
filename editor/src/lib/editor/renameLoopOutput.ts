import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { canvasesAlong } from './canvasesAlong'
import { isLoop } from './isLoop'
import { rewireCanvas } from './rewireCanvas'
import { rewireInside } from './rewireInside'

/**
 * Renames output [from] of the loop [loopName], on the canvas at [path], to [to]: what reads it as
 * `loop.output` on that canvas, the loop around it, and the loops beside it from inside, read the
 * new name.
 */
export function renameLoopOutput(
  nodes: AlgorithmBlock[],
  path: string[],
  loopName: string,
  from: string,
  to: string,
) {
  const levels = canvasesAlong(nodes, path)
  if (levels.length !== path.length + 1) return
  const level = levels[levels.length - 1]
  const loop = level.nodes.find((node) => node.name === loopName)?.type
  if (!isLoop(loop)) return
  const output = loop.outputs.find((candidate) => candidate.name === from)
  if (output === undefined) return
  output.name = to
  const old = `${loopName}.${from}`
  const renamed = (id: string) => (id === old ? `${loopName}.${to}` : id)
  rewireCanvas(level.nodes, level.loop, renamed)
  // The loop's own blocks can't read its outputs.
  for (const node of level.nodes) if (node.name !== loopName) rewireInside(node, loopName, renamed)
}
