/** One line of the sidebar's inputs list. */
export type InputEntry = {
  /** As blocks read it: `rate`, or `savings.tax`. */
  id: string
  /** How many blocks read it. */
  readers: number
}

/** The inputs list's lines for [ids], with their readers' count from [readers]. */
export function inputEntriesOf(
  ids: string[],
  readers: ReadonlyMap<string, string[]>,
): InputEntry[] {
  return ids.map((id) => ({
    id,
    readers: readers.get(id)?.length ?? 0,
  }))
}
