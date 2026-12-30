import type { z } from 'zod'

/**
 * [value] as pretty-printed JSON with only [schema]'s fields, in the schema's order, so the same
 * value always gives the same text (an edited value is told from the opened one by its text).
 * zod docs: https://zod.dev/api#objects
 * "By default, unrecognized keys are _stripped_ from the parsed result:"
 * [value] already has the schema's type, so this throws only on what a type can't rule out, such
 * as NaN where the schema wants a number.
 */
export function writeJson<T>(value: T, schema: z.ZodType<T>): string {
  return JSON.stringify(schema.parse(value), null, 2)
}
