import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { inputRowsOf } from './inputRowsOf'

/** Every id a block reads from the canvas around it, connected rows only (the library's Canvas.readsOf). */
export function readsOf(block: AlgorithmBlock): string[] {
  const rows = inputRowsOf(block)
    .map((row) => row.id)
    .filter((id) => id !== '')
  const kind = block.type
  if (kind.kind !== 'SearchLoop' || kind.candidates.kind !== 'Listed') return rows
  const slotSources = kind.candidates.candidates.flatMap((candidate) =>
    candidate.inputs.flatMap((input) =>
      input === null || input.id === ''
        ? []
        : [
            input.id,
          ],
    ),
  )
  return [
    ...rows,
    ...slotSources,
  ]
}
