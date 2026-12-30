import { NAME_RULES } from './nameRules'

/** A problem and the block it names; [block] is '' for problems about the whole definition. */
export type ProblemPlace = {
  /** Loop names from the top level down to the block's canvas. */
  path: string[]
  block: string
  message: string
}

/**
 * Places the library's problems with a definition, which start with the block they name
 * (`savings › interest: …`). SECURITY: messages quote the submitted definition's own ids; they are
 * only ever rendered as text.
 */
export function problemPlaces(problems: string[]): ProblemPlace[] {
  return problems.map((message) => {
    const at = message.indexOf(': ')
    const segments = at < 0 ? [] : message.slice(0, at).split(' › ')
    const block = segments.at(-1) ?? ''
    if (!segments.every((segment) => NAME_RULES.pattern.test(segment)))
      return {
        path: [],
        block: '',
        message,
      }
    return {
      path: segments.slice(0, -1),
      block,
      message,
    }
  })
}
