import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { blockNameProblem } from './blockNameProblem'
import type { Scope } from './scopeOf'

/**
 * Why the block [current], on a canvas of [nodes] with [scope], can't be renamed [name]; '' when it
 * can, or when the name stays. Beyond the library's naming rules, a name already read on the canvas
 * as a loop value, a value of a canvas around or a host input would take those reads over without
 * anyone wiring them.
 */
export function renameProblem(
  name: string,
  current: string,
  nodes: AlgorithmBlock[],
  scope: Scope,
): string {
  if (name === current) return ''
  const own = blockNameProblem(
    name,
    nodes.filter((node) => node.name !== current),
  )
  if (own !== '') return own
  if (scope.loopValues.includes(name)) return `${name} is a value of the loop here.`
  if (scope.around.includes(name))
    return `${name} is a block around the loop: a block of that name here would take over its reads.`
  if (scope.runInputs.includes(name))
    return `${name} is passed in by the host: a block of that name would take over its reads.`
  return ''
}
