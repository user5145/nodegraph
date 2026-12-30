/**
 * The library's naming rules, checked here to answer as a name is typed.
 */
export const NAME_RULES: {
  /** Letters, digits and _, starting with a letter, 64 at most. */
  pattern: RegExp
  /** What a search loop provides besides its own values: no block, loop input or output takes them. */
  reserved: readonly string[]
} = {
  pattern: /^[A-Za-z][A-Za-z0-9_]{0,63}$/,
  reserved: [
    'candidate',
    'winner',
  ],
}
