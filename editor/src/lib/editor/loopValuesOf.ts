import type { BlockKind } from '$lib/editor/algorithmDefinition'

/** The values a loop provides to the blocks inside it: its inputs, its range or slots, and a search loop's candidate number. */
export function loopValuesOf(loop: BlockKind): string[] {
  if (loop.kind === 'RepeatLoop')
    return [
      ...loop.inputs.map((input) => input.id),
      loop.range.id,
    ]
  if (loop.kind !== 'SearchLoop') return []
  const candidateValues =
    loop.candidates.kind === 'Listed'
      ? loop.candidates.slots.map((slot) => slot.id)
      : [
          loop.candidates.range.id,
        ]
  return [
    ...loop.inputs.map((input) => input.id),
    ...candidateValues,
    'candidate',
  ]
}
