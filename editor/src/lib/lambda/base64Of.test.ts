import { describe, expect, it } from 'vitest'
import { base64Of } from './base64Of'

describe('base64Of', () => {
  it("given a Wasm module's first bytes, when encoded, then they are the base64 every module starts with", () => {
    // given: "\0asm", the magic number, and version 1
    const bytes = new Uint8Array([
      0x00,
      0x61,
      0x73,
      0x6d,
      0x01,
      0x00,
      0x00,
      0x00,
    ])

    // when
    const encoded = base64Of(bytes)

    // then
    expect(encoded).toBe('AGFzbQEAAAA=')
  })

  it('given bytes above 127, when encoded, then each stays one byte', () => {
    // given
    const bytes = new Uint8Array([
      0xff,
      0x80,
      0xfe,
    ])

    // when
    const encoded = base64Of(bytes)

    // then
    expect(encoded).toBe('/4D+')
  })
})
