import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { blockNameProblem } from './blockNameProblem'
import { blockPathsNamed } from './blockPathsNamed'
import type { Scope } from './scopeOf'

/**
 * Why the block [current], on a canvas of [nodes] with [scope], can't be renamed [name]; '' when it
 * can, or when the name stays. [everywhere] is the definition's top level. Beyond the library's
 * naming rules, which only keep names apart on one canvas, no other block anywhere may have the
 * name, so a name always means one block wherever it is read. A name already read on the canvas as
 * a loop value, a value around the loop or a host input would take those reads over without anyone
 * wiring them.
 */
export function renameProblem(
  name: string,
  current: string,
  nodes: AlgorithmBlock[],
  scope: Scope,
  everywhere: AlgorithmBlock[],
): string {
  if (name === current) return ''
  const own = blockNameProblem(
    name,
    nodes.filter((node) => node.name !== current),
  )
  if (own !== '') return own
  const elsewhere = blockPathsNamed(everywhere, name)[0]
  if (elsewhere !== undefined)
    return `A block ${elsewhere.length === 0 ? 'at the top level' : `inside ${elsewhere.join(' › ')}`} is already named ${name}.`
  if (scope.loopValues.includes(name)) return `${name} is a value of the loop here.`
  if (scope.around.includes(name))
    return `${name} is a value around the loop: a block of that name here would take over its reads.`
  if (scope.runInputs.includes(name))
    return `${name} is passed in by the host: a block of that name would take over its reads.`
  return ''
}
