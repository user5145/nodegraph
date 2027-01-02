/** A SHA-256 as 64 lowercase hex digits. */
export type Sha256Hex = string & {
  readonly brand: 'Sha256Hex'
}

/** The SHA-256 of `text` as UTF-8, through the platform's Web Crypto. */
export async function sha256Hex(text: string): Promise<Sha256Hex> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  ) as Sha256Hex
}
