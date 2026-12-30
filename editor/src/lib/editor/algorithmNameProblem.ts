// The library's rule for algorithm names, checked here to answer as the name is typed.
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/

/** Why [name] can't name an algorithm; '' when it can. */
export function algorithmNameProblem(name: string): string {
  if (!NAME.test(name))
    return "A name is letters, digits, '.', '_' or '-', starting with a letter or digit (64 at most)."
  return ''
}
