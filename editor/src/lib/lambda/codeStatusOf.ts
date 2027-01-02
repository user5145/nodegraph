import type { CodeStatus } from './codeStatus'
import { sha256Hex } from './sha256Hex'
import type { WasmCode } from './wasmCode'

/** Tells by the SHA-256 the last build recorded whether the Wasm is built from this code. */
export async function codeStatusOf(code: WasmCode): Promise<CodeStatus> {
  if (code.wasm === '') return 'not built'
  return (await sha256Hex(code.source)) === code.sourceSha256 ? 'built' : 'out of date'
}
