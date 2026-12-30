/**
 * A rename asked for in the editor, carried up to the page that owns the definition: a block on the
 * canvas at [path], or an output, variable or input of the loop [loop] there.
 */
export type RenameRequest =
  | {
      what: 'block'
      path: string[]
      from: string
      to: string
    }
  | {
      what: 'output' | 'variable' | 'input'
      path: string[]
      loop: string
      from: string
      to: string
    }
