import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { canvasesAlong } from './canvasesAlong'
import { rewireCanvas } from './rewireCanvas'
import { rewireInside } from './rewireInside'

/**
 * Renames the block [from] on the canvas at [path] to [to], and rewires every read of it by the
 * library's scoping. Its own canvas reads it by name, or a loop's outputs as `loop.output`, and so
 * does the loop around that canvas through its stop rules, best output and outputs; an output keeps
 * its own name, so nothing further out changes. The loops beside it read it by name from inside,
 * down to where a block of theirs takes that name. A repeat loop's variables are read inside it as
 * `loop.variable`, so those reads follow too.
 */
export function renameBlock(nodes: AlgorithmBlock[], path: string[], from: string, to: string) {
  const levels = canvasesAlong(nodes, path)
  if (levels.length !== path.length + 1) return
  const level = levels[levels.length - 1]
  const block = level.nodes.find((node) => node.name === from)
  if (block === undefined) return
  block.name = to
  const dotted = (id: string) => (id.startsWith(`${from}.`) ? `${to}${id.slice(from.length)}` : id)
  const renamed = (id: string) => (id === from ? to : dotted(id))
  rewireCanvas(level.nodes, level.loop, renamed)
  // Inside the block itself its bare name isn't its own: a loop's blocks can't read the loop.
  for (const node of level.nodes) rewireInside(node, from, node === block ? dotted : renamed)
}
