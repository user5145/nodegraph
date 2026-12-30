/** [base] when it isn't [taken], else base2, base3…: the first free one. */
export function numberedName(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base
  let number = 2
  while (taken.has(`${base}${number}`)) number++
  return `${base}${number}`
}
