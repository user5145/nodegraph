/** A block's AssemblyScript, the Wasm built from it (base64), and the code's SHA-256 at that build. */
export type WasmCode = {
  source: string
  sourceSha256: string
  wasm: string
}
