/**
 * A rename asked for in the editor, carried up to the page that owns the definition: a block on the
 * canvas at [path], or an output or a variable of the loop [loop] there.
 */
export type RenameRequest =
  | {
      what: 'block'
      path: string[]
      from: string
      to: string
    }
  | {
      what: 'output' | 'variable'
      path: string[]
      loop: string
      from: string
      to: string
    }
