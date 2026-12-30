import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { readJson } from '$lib/readJson'

const Point = z.object({
  x: z.number(),
  y: z.number(),
})

type Tree = {
  kids: Tree[]
}
const Tree: z.ZodType<Tree> = z.object({
  get kids() {
    return z.array(Tree)
  },
})

beforeEach(() => {
  vi.spyOn(console, 'debug').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('reading JSON as a value of a schema', () => {
  it('given JSON that matches, when read, then its value comes back', () => {
    expect(readJson('{"x": 1, "y": 2}', Point)).toEqual({
      ok: true,
      value: {
        x: 1,
        y: 2,
      },
    })
  })

  it('given fields the schema does not name, when read, then they are dropped', () => {
    const read = readJson('{"x": 1, "y": 2, "note": "hi"}', Point)

    expect(read.ok && read.value).toEqual({
      x: 1,
      y: 2,
    })
  })

  it.each([
    'not json',
    '',
    'null',
    '[]',
    '{"x": 1}',
    '{"x": "1", "y": 2}',
  ])('given %j, when read, then it is refused', (text) => {
    expect(readJson(text, Point).ok).toBe(false)
  })

  it('given JSON nested deeper than the call stack allows, when read, then it is refused instead of throwing', () => {
    const depth = 100_000
    const text = `${'{"kids":['.repeat(depth)}${']}'.repeat(depth)}`

    expect(readJson(text, Tree).ok).toBe(false)
  })
})
