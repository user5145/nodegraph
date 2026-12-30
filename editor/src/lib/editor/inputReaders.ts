import type { AlgorithmBlock, BlockKind } from '$lib/editor/algorithmDefinition'
import { blockKey } from './blockKey'
import { isLoop } from './isLoop'
import { loopValuesOf } from './loopValuesOf'
import { readsOf } from './readsOf'

type Around = ReadonlyMap<string, ReadonlySet<string>>

/**
 * Who reads what isn't made on their own canvas, with the block keys of the readers: host inputs,
 * ids nothing on the reader's canvas provides; and loop variables, `<loop>.<name>` of a repeat loop
 * around the reader. Follows the library's order of resolving an id:
 * a dotted name (a loop here, else a loop around), a block, a loop value, a run input.
 */
export function inputReaders(nodes: AlgorithmBlock[]): ReadonlyMap<string, string[]> {
  const readers = new Map<string, string[]>()
  collect(nodes, null, [], new Map(), readers)
  return readers
}

function collect(
  nodes: AlgorithmBlock[],
  loop: BlockKind | null,
  path: string[],
  around: Around,
  readers: Map<string, string[]>,
) {
  const blocks = new Set(nodes.map((node) => node.name.id))
  const provided = new Set([
    ...blocks,
    ...(loop === null ? [] : loopValuesOf(loop)),
  ])
  for (const node of nodes) {
    for (const id of readsOf(node)) {
      if (!fromOutside(id, blocks, provided, around)) continue
      const known = readers.get(id)
      if (known === undefined)
        readers.set(id, [
          blockKey(path, node.name.id),
        ])
      else known.push(blockKey(path, node.name.id))
    }
    const kind = node.type
    if (!isLoop(kind)) continue
    const inside =
      kind.kind === 'RepeatLoop'
        ? new Map([
            ...around,
            [
              node.name.id,
              new Set(kind.variables.map((variable) => variable.name.id)),
            ],
          ])
        : around
    collect(
      kind.nodes,
      kind,
      [
        ...path,
        node.name.id,
      ],
      inside,
      readers,
    )
  }
}

// A dotted name is a loop's output when that loop is on this canvas, else a variable of a loop around.
function fromOutside(
  id: string,
  blocks: Set<string>,
  provided: Set<string>,
  around: Around,
): boolean {
  const dot = id.indexOf('.')
  if (dot < 0) return !provided.has(id)
  const loop = id.slice(0, dot)
  return !blocks.has(loop) && (around.get(loop)?.has(id.slice(dot + 1)) ?? false)
}
