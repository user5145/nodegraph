import { describe, expect, it } from 'vitest'
import { codeStatusOf } from './codeStatusOf'
import { sha256Hex } from './sha256Hex'

// Whether a block's Wasm is built from its code, told by the SHA-256 its last build recorded.

const SOURCE = 'export function calculate(): void {}'

describe('codeStatusOf', () => {
  it('given no module, when checked, then the code is not built', async () => {
    const status = await codeStatusOf({
      source: SOURCE,
      sourceSha256: '',
      wasm: '',
    })

    expect(status).toBe('not built')
  })

  it("given a module and the code's SHA-256 from its build, when checked, then the code is built", async () => {
    const code = {
      source: SOURCE,
      sourceSha256: await sha256Hex(SOURCE),
      wasm: 'AGFzbQ==',
    }

    const status = await codeStatusOf(code)

    expect(status).toBe('built')
  })

  it('given code changed after its build, when checked, then it is out of date', async () => {
    const code = {
      source: `${SOURCE}\n// changed`,
      sourceSha256: await sha256Hex(SOURCE),
      wasm: 'AGFzbQ==',
    }

    const status = await codeStatusOf(code)

    expect(status).toBe('out of date')
  })
})
