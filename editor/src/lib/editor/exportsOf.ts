import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'

/** What a block makes readable beside it: its name, or a loop's `loop.output` values. */
export function exportsOf(node: AlgorithmBlock): string[] {
  const name = node.name.id
  const kind = node.type
  if (kind.kind === 'RepeatLoop') return kind.outputs.map((output) => `${name}.${output.name.id}`)
  if (kind.kind !== 'SearchLoop')
    return [
      name,
    ]
  const ranged =
    kind.candidates.kind === 'Ranged'
      ? [
          `${name}.${kind.candidates.range.id.id}`,
        ]
      : []
  return [
    `${name}.winner`,
    ...ranged,
    ...kind.outputs.map((output) => `${name}.${output.name.id}`),
  ]
}
