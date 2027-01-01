import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import { addConstant } from './addConstant'
import { connectInput } from './connectInput'
import type { ConstantPorts } from './constantPorts'
import type { ConstantValue } from './constantValue'
import { dropUnreadConstants } from './dropUnreadConstants'
import { freeBlockName } from './freeBlockName'
import { renameProblem } from './renameProblem'
import type { Scope } from './scopeOf'

/**
 * The constants of one canvas, as its cards' rows hold them: [nodes] are the canvas's blocks, which
 * the constants are among, [loop] the loop the canvas is the inside of, and [scope] what its rows
 * can read, so a new constant takes a name nothing there has. [everywhere] is the definition's top
 * level: a new or renamed constant takes no name another block has anywhere.
 */
export function constantPortsOf(
  nodes: AlgorithmBlock[],
  loop: BlockKind | null,
  scope: Scope,
  everywhere: AlgorithmBlock[],
): ConstantPorts {
  const constants = new Map(
    nodes.flatMap(
      (
        node,
      ): [
        string,
        ConstantValue,
      ][] =>
        node.type.kind === 'Constant'
          ? [
              [
                node.name,
                {
                  name: node.name,
                  value: node.type.value,
                  unitLabel: node.type.unitLabel,
                },
              ],
            ]
          : [],
    ),
  )
  return {
    named: (id) => constants.get(id),
    add: (block, place) => {
      const name = freeBlockName('Constant', nodes, scope, everywhere)
      addConstant(nodes, block, place, name, 0)
      return name
    },
    remove: (block, place) => {
      connectInput(block, place, '')
      dropUnreadConstants(nodes, loop)
    },
    set: (name, value, unitLabel) => {
      const kind = nodes.find((node) => node.name === name)?.type
      if (kind?.kind !== 'Constant') return
      kind.value = value
      kind.unitLabel = unitLabel
    },
    nameProblem: (name, current) => renameProblem(name, current, nodes, scope, everywhere),
  }
}
