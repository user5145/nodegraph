import type { BlockKind, LoopRange } from '$lib/editor/algorithmDefinition'

/** The range of a repeat loop, or of a search loop's ranged candidates; undefined for anything else. */
export function loopRangeOf(kind: BlockKind): LoopRange | undefined {
  if (kind.kind === 'RepeatLoop') return kind.range
  return kind.kind === 'SearchLoop' && kind.candidates.kind === 'Ranged'
    ? kind.candidates.range
    : undefined
}
