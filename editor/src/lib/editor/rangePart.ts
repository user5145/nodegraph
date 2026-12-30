/** A part of a loop range the loop reads around itself when it starts. */
export type RangePart = 'start' | 'end' | 'interval'

export const RANGE_PARTS: readonly RangePart[] = [
  'start',
  'end',
  'interval',
]

/** How the editor names each part on a loop's rows: `month from`, `month to`, `month every`. */
export const RANGE_WORDS: Record<RangePart, string> = {
  start: 'from',
  end: 'to',
  interval: 'every',
}
