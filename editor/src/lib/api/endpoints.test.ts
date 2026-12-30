import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

// The adapter with fetch stubbed (no server).

const Doubling = z.object({
  name: z.string(),
  factor: z.number(),
})

const url = new URL('https://api.test/doubling.json')

const answer = (status: number, body: string) => async () =>
  new Response(body, {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  })

async function adapterAnswering(status: number, body: string) {
  vi.stubGlobal('fetch', answer(status, body))
  vi.spyOn(console, 'debug').mockImplementation(() => {})
  return (await import('./endpoints')).HTTP
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.resetModules()
})

describe('HTTP.get', () => {
  it('given a server sends JSON that matches the schema, when read, then its value comes back', async () => {
    const HTTP = await adapterAnswering(
      200,
      JSON.stringify({
        name: 'doubling',
        factor: 2,
      }),
    )

    const read = await HTTP.get(url, Doubling)

    expect(read).toEqual({
      ok: true,
      value: {
        name: 'doubling',
        factor: 2,
      },
    })
  })

  it('given a server sends JSON that does not match the schema, when read, then it is refused', async () => {
    const HTTP = await adapterAnswering(
      200,
      JSON.stringify({
        name: 'doubling',
        factor: '2',
      }),
    )

    expect((await HTTP.get(url, Doubling)).ok).toBe(false)
  })

  it('given an answer over 5 MiB, when read, then it is refused even though it matches', async () => {
    const HTTP = await adapterAnswering(200, JSON.stringify('x'.repeat(5 * 1024 * 1024)))

    expect((await HTTP.get(url, z.string())).ok).toBe(false)
  })

  it('given the server answers with an error status, when read, then the call throws', async () => {
    const HTTP = await adapterAnswering(404, '')

    await expect(HTTP.get(url, Doubling)).rejects.toThrow()
  })
})
