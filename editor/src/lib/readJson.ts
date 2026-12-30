import type { z } from 'zod'
import { log } from '$lib/log'

const SCOPE = 'json'

export type JsonRead<T> =
  | {
      ok: true
      value: T
    }
  | {
      ok: false
    }

/**
 * [text] as a value of [schema], such as a file someone picked or a server's answer: refused unless
 * it is JSON and every field matches. Fields the schema doesn't name are dropped.
 */
export function readJson<T>(text: string, schema: z.ZodType<T>): JsonRead<T> {
  try {
    const read = schema.safeParse(JSON.parse(text))
    if (read.success)
      return {
        ok: true,
        value: read.data,
      }
    const [first] = read.error.issues
    log.debug(SCOPE, `refused at ${first?.path.join('.') || 'the top'}: ${first?.message}`)
    return {
      ok: false,
    }
  } catch {
    // Not JSON, or nested deeper than the call stack allows.
    log.debug(SCOPE, 'refused: not JSON, or nested too deep to read')
    return {
      ok: false,
    }
  }
}
