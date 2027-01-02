/** What a block returned in one of its runs, as its card shows it: a value, or the error it failed with. */
export type BlockResult =
  | {
      kind: 'value'
      value: number
    }
  | {
      kind: 'error'
      reason: string
    }
