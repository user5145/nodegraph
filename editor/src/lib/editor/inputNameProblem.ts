import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { blockNameProblem } from './blockNameProblem'
import { isLoop } from './isLoop'
import { loopValuesOf } from './loopValuesOf'
import type { Scope } from './scopeOf'

/**
 * Why [name] can't be added as a new host input to the definition of [nodes] with the
 * definition-wide [scope]; '' when it can. Names follow the library's rules. A host input can't
 * share a name with a block or loop value anywhere: where one is in reach, it would be read instead.
 */
export function inputNameProblem(name: string, nodes: AlgorithmBlock[], scope: Scope): string {
  const own = blockNameProblem(name, [])
  if (own !== '') return own
  if (scope.runInputs.includes(name)) return `${name} is already listed.`
  if (namesIn(nodes).has(name))
    return `${name} is a block or a loop value: blocks in its reach would read that instead.`
  return ''
}

function namesIn(nodes: AlgorithmBlock[]): Set<string> {
  const names = new Set<string>()
  const visit = (canvas: AlgorithmBlock[]) => {
    for (const node of canvas) {
      names.add(node.name.id)
      const kind = node.type
      if (!isLoop(kind)) continue
      for (const value of loopValuesOf(kind)) names.add(value)
      visit(kind.nodes)
    }
  }
  visit(nodes)
  return names
}
