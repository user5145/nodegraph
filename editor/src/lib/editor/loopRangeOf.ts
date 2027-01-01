import type { BlockKind, RangedCandidates } from '$lib/editor/algorithmDefinition'

/** The range of a search loop's ranged candidates; undefined for anything else. */
export function loopRangeOf(kind: BlockKind): RangedCandidates | undefined {
  return kind.kind === 'SearchLoop' && kind.candidates.kind === 'Ranged'
    ? kind.candidates
    : undefined
}
