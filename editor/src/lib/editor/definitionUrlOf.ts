export type DefinitionUrl =
  | {
      ok: true
      url: URL
    }
  | {
      ok: false
    }

/**
 * The URL a person typed or pasted to load a definition from, read against the page's own [base] so
 * a path on the same server works too. Only http and https: the browser fetches it, and other
 * schemes such as file: are not servers.
 */
export function definitionUrlOf(text: string, base: string): DefinitionUrl {
  if (text.trim() === '')
    return {
      ok: false,
    }
  try {
    const url = new URL(text.trim(), base)
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? {
          ok: true,
          url,
        }
      : {
          ok: false,
        }
  } catch {
    return {
      ok: false,
    }
  }
}
