import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import { blockKey } from './blockKey'
import { exportsOf } from './exportsOf'
import { isLoop } from './isLoop'
import { loopValuesOf } from './loopValuesOf'
import { readsOf } from './readsOf'

/** A canvas around the one being read, with the canvases around it in turn: nearest first. */
type Around = {
  /** What it provides by name: its blocks, constants included, loop outputs and its loop's values. */
  provided: ReadonlySet<string>
  /** The loop on it that the reader is inside of: its blocks can't read the loop itself. */
  entered: string
  /** The entered loop's own variables, as `<loop>.<name>`. */
  variables: ReadonlySet<string>
  outer: Around | null
}

/**
 * Who reads what isn't made on their own canvas, with the block keys of the readers: host inputs,
 * ids nothing on the reader's canvas or the canvases around provides; and loop variables,
 * `<loop>.<name>` of a repeat loop around the reader. Follows the library's order of resolving an
 * id: a block here (a dotted id by the block before the dot), a loop value, a value of a canvas
 * around, nearest first, and only then a variable.
 */
export function inputReaders(nodes: AlgorithmBlock[]): ReadonlyMap<string, string[]> {
  const readers = new Map<string, string[]>()
  collect(nodes, null, [], null, readers)
  return readers
}

function collect(
  nodes: AlgorithmBlock[],
  loop: BlockKind | null,
  path: string[],
  around: Around | null,
  readers: Map<string, string[]>,
) {
  const blocks = new Set(nodes.map((node) => node.name))
  const loopValues = loop === null ? [] : loopValuesOf(loop)
  const provided = new Set([
    ...nodes.flatMap(exportsOf),
    ...loopValues,
  ])
  for (const node of nodes) {
    for (const id of readsOf(node)) {
      if (blocks.has(id.split('.')[0]) || loopValues.includes(id)) continue
      if (!readFromOutside(id, around)) continue
      const known = readers.get(id)
      if (known === undefined)
        readers.set(id, [
          blockKey(path, node.name),
        ])
      else known.push(blockKey(path, node.name))
    }
    const kind = node.type
    if (!isLoop(kind)) continue
    collect(
      kind.nodes,
      kind,
      [
        ...path,
        node.name,
      ],
      {
        provided,
        entered: node.name,
        variables: new Set(
          kind.kind === 'RepeatLoop'
            ? Object.keys(kind.variables).map((variable) => `${node.name}.${variable}`)
            : [],
        ),
        outer: around,
      },
      readers,
    )
  }
}

// A host input when no canvas around provides it; a dotted id only ever counts as a loop variable.
function readFromOutside(id: string, around: Around | null): boolean {
  for (let level = around; level !== null; level = level.outer)
    if (level.provided.has(id) && id.split('.')[0] !== level.entered) return false
  if (!id.includes('.')) return true
  for (let level = around; level !== null; level = level.outer)
    if (level.variables.has(id)) return true
  return false
}
