import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { canvasesAlong } from './canvasesAlong'
import { rewireInside } from './rewireInside'

/**
 * Renames variable [from] of the repeat loop [loopName], on the canvas at [path], to [to], keeping
 * its place among the loop's variables: what reads it or changes it as `loop.variable` inside the
 * loop, nested loops included, uses the new name.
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
  const loop = levels[levels.length - 1].nodes.find((node) => node.name === loopName)
  if (loop === undefined || loop.type.kind !== 'RepeatLoop') return
  if (!Object.hasOwn(loop.type.variables, from)) return
  loop.type.variables = Object.fromEntries(
    Object.entries(loop.type.variables).map(([name, value]) => [
      name === from ? to : name,
      value,
    ]),
  )
  const old = `${loopName}.${from}`
  rewireInside(loop, loopName, (id) => (id === old ? `${loopName}.${to}` : id))
}
