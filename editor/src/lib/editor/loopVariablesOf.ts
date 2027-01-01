import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'

/** Every variable of every repeat loop in [nodes], nested ones included, as `<loop>.<name>`, sorted. */
export function loopVariablesOf(nodes: AlgorithmBlock[]): string[] {
  const variables = nodes.flatMap((node): string[] => {
    const kind = node.type
    if (kind.kind === 'SearchLoop') return loopVariablesOf(kind.nodes)
    if (kind.kind !== 'RepeatLoop') return []
    return [
      ...Object.keys(kind.variables).map((variable) => `${node.name}.${variable}`),
      ...loopVariablesOf(kind.nodes),
    ]
  })
  return [
    ...new Set(variables),
  ].sort()
}
