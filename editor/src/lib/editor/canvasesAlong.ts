import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { isLoop } from './isLoop'

/** One canvas on the way down a path: its blocks, and the loop it is the inside of (none at the top). */
export type CanvasLevel = {
  nodes: AlgorithmBlock[]
  loop: AlgorithmBlock | null
}

/**
 * The canvases from the top level down to the one at [path] (loop names from the top), the top
 * level first. It stops early where a name on the path isn't a loop on its canvas.
 */
export function canvasesAlong(nodes: AlgorithmBlock[], path: string[]): CanvasLevel[] {
  const levels: CanvasLevel[] = [
    {
      nodes,
      loop: null,
    },
  ]
  for (const name of path) {
    const loop = levels[levels.length - 1].nodes.find((node) => node.name.id === name)
    if (loop === undefined || !isLoop(loop.type)) break
    levels.push({
      nodes: loop.type.nodes,
      loop,
    })
  }
  return levels
}
