import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import type { ConstantValue } from './constantValue'
import type { InputPlace } from './inputRowsOf'

/**
 * What a block card can do with the constants of its canvas. The canvas owns them, as it owns its
 * blocks: a constant is a block of the canvas in the definition, shown only in the row reading it.
 */
export type ConstantPorts = {
  /** The constant on this canvas named [id]; undefined when [id] names anything else. */
  named: (id: string) => ConstantValue | undefined
  /** Puts a new constant on the row at [place] of [block]; returns its name. */
  add: (block: AlgorithmBlock, place: InputPlace) => string
  /** Lets the row at [place] of [block] go of its constant, which goes once nothing reads it. */
  remove: (block: AlgorithmBlock, place: InputPlace) => void
  set: (name: string, value: number, unitLabel: string) => void
  /** Why the constant [current] can't be renamed [name]; '' when it can, or the name stays. */
  nameProblem: (name: string, current: string) => string
}
