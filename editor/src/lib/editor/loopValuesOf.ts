import type { BlockKind } from '$lib/editor/algorithmDefinition'

/**
 * The values a loop provides to the blocks inside it: a search loop's `candidate`, and the slots of
 * its listed candidates. A repeat loop provides none: its variables are read as `<loop>.<name>`.
 */
export function loopValuesOf(loop: BlockKind): string[] {
  if (loop.kind !== 'SearchLoop') return []
  const slots =
    loop.candidates.kind === 'Listed'
      ? loop.candidates.candidates.flatMap((candidate) => Object.keys(candidate.inputs))
      : []
  return [
    ...new Set([
      'candidate',
      ...slots,
    ]),
  ]
}
