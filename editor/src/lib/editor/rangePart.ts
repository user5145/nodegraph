/** A part of a search loop's range, read around the loop when it starts. */
export type RangePart = 'start' | 'end' | 'interval'

export const RANGE_PARTS: readonly RangePart[] = [
  'start',
  'end',
  'interval',
]

/** How the editor names each part on a loop's rows: `candidate from`, `candidate to`, `candidate every`. */
export const RANGE_WORDS: Record<RangePart, string> = {
  start: 'from',
  end: 'to',
  interval: 'every',
}
