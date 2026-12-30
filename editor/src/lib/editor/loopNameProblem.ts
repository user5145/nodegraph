import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { blockNameProblem } from './blockNameProblem'
import { isLoop, type LoopKind } from './isLoop'
import { loopValuesOf } from './loopValuesOf'

/** A part of a loop with a name of its own, renamed on the loop's card. */
export type LoopPart = 'input' | 'variable' | 'output'

const TAKEN: Record<LoopPart, string> = {
  input: 'provides a value named',
  variable: 'has a variable named',
  output: 'has an output or value named',
}

/**
 * Why [part] [current] of [loop] can't be renamed [name]; '' when it can, or the name stays. Each
 * takes the block naming rule and must be free among what it is read beside: an input is read
 * inside the loop like a block, so no block inside and no other value the loop provides may have
 * it; a variable is read as `<loop>.<name>` beside the loop's other variables; an output as
 * `<loop>.<name>` beside its other outputs and a search's range value.
 */
export function loopNameProblem(
  loop: AlgorithmBlock,
  part: LoopPart,
  name: string,
  current: string,
): string {
  if (name === current) return ''
  const kind = loop.type
  if (!isLoop(kind)) return ''
  const own = blockNameProblem(name, part === 'input' ? kind.nodes : [])
  if (own !== '') return own
  return takenBeside(kind, part).includes(name)
    ? `${loop.name.id} already ${TAKEN[part]} ${name}.`
    : ''
}

function takenBeside(loop: LoopKind, part: LoopPart): string[] {
  if (part === 'input') return loopValuesOf(loop)
  if (part === 'variable')
    return loop.kind === 'RepeatLoop' ? loop.variables.map((variable) => variable.name.id) : []
  const range =
    loop.kind === 'SearchLoop' && loop.candidates.kind === 'Ranged'
      ? [
          loop.candidates.range.id.id,
        ]
      : []
  return [
    ...loop.outputs.map((output) => output.name.id),
    ...range,
  ]
}
