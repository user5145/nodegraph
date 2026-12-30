import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { writeJson } from '$lib/writeJson'

const Point = z.object({
  x: z.number(),
  y: z.number(),
})
type Point = z.infer<typeof Point>

describe('writing a value of a schema as JSON', () => {
  it("given fields out of order and one the schema doesn't name, when written, then only the schema's fields are written, in its order", () => {
    const value = {
      y: 2,
      note: 'hi',
      x: 1,
    }

    expect(writeJson<Point>(value, Point)).toBe('{\n  "x": 1,\n  "y": 2\n}')
  })

  it('given NaN where the schema wants a number, when written, then it throws', () => {
    expect(() =>
      writeJson(
        {
          x: Number.NaN,
          y: 2,
        },
        Point,
      ),
    ).toThrow()
  })
})
