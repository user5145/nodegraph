import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { blockNameProblem } from './blockNameProblem'
import { isLoop, type LoopKind } from './isLoop'

/** A part of a loop with a name of its own, renamed on the loop's card. */
export type LoopPart = 'variable' | 'output'

const TAKEN: Record<LoopPart, string> = {
  variable: 'has a variable named',
  output: 'has an output named',
}

/**
 * Why [part] [current] of [loop] can't be renamed [name]; '' when it can, or the name stays. Each
 * takes the block naming rule and must be free among what it is read beside: a variable is read as
 * `<loop>.<name>` beside the loop's other variables, an output as `<loop>.<name>` beside its other
 * outputs (and a search's `winner`, which the naming rule reserves).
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
  const own = blockNameProblem(name, [])
  if (own !== '') return own
  return takenBeside(kind, part).includes(name)
    ? `${loop.name} already ${TAKEN[part]} ${name}.`
    : ''
}

function takenBeside(loop: LoopKind, part: LoopPart): string[] {
  if (part === 'output') return loop.outputs.map((output) => output.name)
  return loop.kind === 'RepeatLoop' ? Object.keys(loop.variables) : []
}
