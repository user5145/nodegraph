/** `bytes` in base64, as a definition holds Wasm. btoa takes a string of one character per byte. */
export function base64Of(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}
