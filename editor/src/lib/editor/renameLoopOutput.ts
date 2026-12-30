import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { canvasesAlong } from './canvasesAlong'
import { isLoop } from './isLoop'
import { rewireCanvas } from './rewireCanvas'

/**
 * Renames output [from] of the loop [loopName], on the canvas at [path], to [to]: what reads it as
 * `loop.output` on that canvas, and the loop around it, read the new name.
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
  const loop = level.nodes.find((node) => node.name.id === loopName)?.type
  if (!isLoop(loop)) return
  const output = loop.outputs.find((candidate) => candidate.name.id === from)
  if (output === undefined) return
  output.name = {
    id: to,
  }
  const old = `${loopName}.${from}`
  rewireCanvas(level.nodes, level.loop, (id) => (id === old ? `${loopName}.${to}` : id))
}
