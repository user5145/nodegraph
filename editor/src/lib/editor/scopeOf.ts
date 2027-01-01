import type { AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import { type CanvasLevel, canvasesAlong } from './canvasesAlong'
import { exportsOf } from './exportsOf'
import { inputReaders } from './inputReaders'
import { loopValuesOf } from './loopValuesOf'

/** What an input inside one canvas can read, grouped the way the source picker shows it. */
export type Scope = {
  /** Blocks of this canvas, and loop outputs as `loop.output`: what a pipe can carry. */
  blocks: string[]
  /** Constants of this canvas. The editor shows each in the one port reading it, never as a card. */
  constants: string[]
  /** Values the enclosing loop provides inside itself. */
  loopValues: string[]
  /**
   * What the canvases around this one provide, nearest first: their blocks (constants aside), loop
   * outputs and loop values. Read by name, as no pipe leaves its own canvas.
   */
  around: string[]
  /** `<loop>.<name>` for every variable of the repeat loops around this canvas. */
  variables: string[]
  /** Values the host passes in: every id the definition reads that nothing in it provides, or the editor keeps listed. */
  runInputs: string[]
}

/**
 * The scope of the canvas at [path] (loop names from the top level), following the library's own
 * rules. An unknown path is the top level's scope. [kept] are host
 * inputs the editor keeps listed whether or not a block reads them.
 */
export function scopeOf(
  definition: AlgorithmDefinition,
  path: string[],
  kept: string[] = [],
): Scope {
  const levels = canvasesAlong(definition.nodes, path)
  const known = levels.length === path.length + 1
  const canvas = known ? levels[levels.length - 1] : levels[0]
  const hostInputs = [
    ...inputReaders(definition.nodes).keys(),
  ].filter((id) => !id.includes('.'))
  const loopValues = canvas.loop === null ? [] : loopValuesOf(canvas.loop.type)
  // A block here takes over the reads of its name, and of `name.output`, from the canvases around.
  const names = new Set(canvas.nodes.map((node) => node.name))
  const shadowed = (id: string) => names.has(id.split('.')[0]) || loopValues.includes(id)
  return {
    blocks: canvas.nodes.filter((node) => node.type.kind !== 'Constant').flatMap(exportsOf),
    constants: canvas.nodes
      .filter((node) => node.type.kind === 'Constant')
      .map((node) => node.name),
    loopValues,
    around: known ? aroundOf(levels).filter((id) => !shadowed(id)) : [],
    variables: known ? levels.flatMap(variablesOf) : [],
    runInputs: [
      ...new Set([
        ...hostInputs,
        ...kept,
      ]),
    ].sort(),
  }
}

// Each canvas above the last, nearest first, without the loop the path enters there: a loop's
// blocks can't read the loop itself.
function aroundOf(levels: CanvasLevel[]): string[] {
  const provided = levels
    .slice(0, -1)
    .map((level, index) => ({
      level,
      entered: levels[index + 1].loop,
    }))
    .reverse()
    .flatMap(({ level, entered }) => [
      ...level.nodes
        .filter((node) => node !== entered && node.type.kind !== 'Constant')
        .flatMap(exportsOf),
      ...(level.loop === null ? [] : loopValuesOf(level.loop.type)),
    ])
  return [
    ...new Set(provided),
  ]
}

function variablesOf(level: CanvasLevel): string[] {
  const loop = level.loop
  return loop?.type.kind === 'RepeatLoop'
    ? Object.keys(loop.type.variables).map((variable) => `${loop.name}.${variable}`)
    : []
}
