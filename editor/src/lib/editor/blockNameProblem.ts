import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { NAME_RULES } from './nameRules'

/** Why [name] can't name a new block beside [nodes]; '' when it can. */
export function blockNameProblem(name: string, nodes: AlgorithmBlock[]): string {
  if (!NAME_RULES.pattern.test(name))
    return 'A name is letters, digits and _, starting with a letter (64 at most).'
  if (NAME_RULES.reserved.includes(name)) return `"${name}" is reserved.`
  if (nodes.some((node) => node.name.id === name)) return `A block here is already named ${name}.`
  return ''
}
