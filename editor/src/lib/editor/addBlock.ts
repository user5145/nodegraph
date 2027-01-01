import type { AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import { blockKey } from './blockKey'
import { canvasBox } from './canvasBox'
import { canvasesAlong } from './canvasesAlong'
import { freeBlockName } from './freeBlockName'
import { freeSpot } from './freeSpot'
import { type NewBlockKind, newBlock } from './newBlock'
import { scopeOf } from './scopeOf'
import { wireRangeConstants } from './wireRangeConstants'

/**
 * Adds a new block of [kind] to the canvas at [path] (loop names from the top level), under a name
 * no block in the definition has, and at the first free spot in that canvas's top row. [kept] are the host inputs the editor
 * lists, read or not, which the name keeps clear of too. A new search loop comes with constants for
 * its range. Returns its block key, or '' when the path leads to no canvas.
 */
export function addBlock(
  definition: AlgorithmDefinition,
  path: string[],
  kind: NewBlockKind,
  kept: string[],
): string {
  const levels = canvasesAlong(definition.nodes, path)
  if (levels.length !== path.length + 1) return ''
  const { nodes, loop } = levels[levels.length - 1]
  const scope = scopeOf(definition, path, kept)
  const name = freeBlockName(kind, nodes, scope, definition.nodes)
  const block = newBlock(kind, name, 0, 0)
  const cards = canvasBox(nodes, loop).cards
  const spot = freeSpot(
    // Constants have no card to keep clear of.
    nodes
      .filter((node) => node.type.kind !== 'Constant')
      .map((node) => ({
        x: node.uiPosX,
        y: node.uiPosY,
        ...cards[node.name],
      })),
    canvasBox(
      [
        block,
      ],
      null,
    ).cards[name],
  )
  nodes.push({
    ...block,
    uiPosX: spot.x,
    uiPosY: spot.y,
  })
  // The block as stored on the canvas, not the copy it was made from.
  wireRangeConstants(nodes, nodes[nodes.length - 1], scope, definition.nodes)
  return blockKey(path, name)
}
