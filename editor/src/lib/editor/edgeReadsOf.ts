import type { BlockKind } from '$lib/editor/algorithmDefinition'

/**
 * Every id [loop] reads from its own canvas, connected or not: its stop rules' two sides, the
 * output whose best value wins, and its outputs (the library's roots of a loop's run).
 */
export function edgeReadsOf(loop: BlockKind): string[] {
  if (loop.kind === 'RepeatLoop')
    return [
      ...loop.breakWhen.flatMap((rule) => [
        rule.inputId,
        rule.comparedTo,
      ]),
      ...loop.outputs.map((output) => output.from),
    ]
  if (loop.kind === 'SearchLoop')
    return [
      loop.bestOutput,
      ...loop.outputs.map((output) => output.from),
    ]
  return []
}
