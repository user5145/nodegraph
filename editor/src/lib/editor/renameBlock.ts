import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { canvasesAlong } from './canvasesAlong'
import { rewireCanvas } from './rewireCanvas'
import { rewireInside } from './rewireInside'

/**
 * Renames the block [from] on the canvas at [path] to [to], and rewires every read of it by the
 * library's scoping. Its own canvas reads it by name, or a loop's outputs as `loop.output`, and so
 * does the loop around that canvas through its variables' updates, score and outputs; an output
 * keeps its own name, so nothing further out changes. A repeat loop's variables are read inside it
 * as `loop.variable`, so those reads follow too. A lambda's lambda id follows its name, since the
 * library requires the two to be equal.
 */
export function renameBlock(nodes: AlgorithmBlock[], path: string[], from: string, to: string) {
  const levels = canvasesAlong(nodes, path)
  if (levels.length !== path.length + 1) return
  const level = levels[levels.length - 1]
  const block = level.nodes.find((node) => node.name.id === from)
  if (block === undefined) return
  block.name = {
    id: to,
  }
  if (block.type.kind === 'Lambda')
    block.type.lambdaId = {
      id: to,
    }
  const dotted = (id: string) => (id.startsWith(`${from}.`) ? `${to}${id.slice(from.length)}` : id)
  rewireCanvas(level.nodes, level.loop, (id) => (id === from ? to : dotted(id)))
  rewireInside(block, from, dotted)
}
