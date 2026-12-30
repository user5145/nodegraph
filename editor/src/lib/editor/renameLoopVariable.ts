import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { canvasesAlong } from './canvasesAlong'
import { rewireInside } from './rewireInside'

/**
 * Renames variable [from] of the repeat loop [loopName], on the canvas at [path], to [to]: what
 * reads it as `loop.variable` inside the loop, nested loops included, reads the new name.
 */
export function renameLoopVariable(
  nodes: AlgorithmBlock[],
  path: string[],
  loopName: string,
  from: string,
  to: string,
) {
  const levels = canvasesAlong(nodes, path)
  if (levels.length !== path.length + 1) return
  const loop = levels[levels.length - 1].nodes.find((node) => node.name.id === loopName)
  if (loop === undefined || loop.type.kind !== 'RepeatLoop') return
  const variable = loop.type.variables.find((candidate) => candidate.name.id === from)
  if (variable === undefined) return
  variable.name = {
    id: to,
  }
  const old = `${loopName}.${from}`
  rewireInside(loop, loopName, (id) => (id === old ? `${loopName}.${to}` : id))
}
