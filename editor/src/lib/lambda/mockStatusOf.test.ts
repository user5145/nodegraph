import { describe, expect, it } from 'vitest'
import { mockStatusOf } from './mockStatusOf'
import { sha256Hex } from './sha256Hex'

// Whether a lambda's mock Wasm is built from its code, told by the SHA-256 its last build recorded.

const SOURCE = 'export function calculate(): void {}'

describe('mockStatusOf', () => {
  it('given no module, when checked, then the mock is not built', async () => {
    const status = await mockStatusOf({
      mockWasm: '',
      mockSource: SOURCE,
      mockSourceSha256: '',
    })

    expect(status).toBe('not built')
  })

  it("given a module and the code's SHA-256 from its build, when checked, then the mock is built", async () => {
    const mock = {
      mockWasm: 'AGFzbQ==',
      mockSource: SOURCE,
      mockSourceSha256: await sha256Hex(SOURCE),
    }

    const status = await mockStatusOf(mock)

    expect(status).toBe('built')
  })

  it('given code changed after its build, when checked, then the mock is out of date', async () => {
    const mock = {
      mockWasm: 'AGFzbQ==',
      mockSource: `${SOURCE}\n// changed`,
      mockSourceSha256: await sha256Hex(SOURCE),
    }

    const status = await mockStatusOf(mock)

    expect(status).toBe('out of date')
  })
})
