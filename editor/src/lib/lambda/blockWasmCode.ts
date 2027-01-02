import type {
  BlockKind,
  HostDynamicBlockKind,
  WasmDynamicBlockKind,
} from '$lib/editor/algorithmDefinition'
import type { WasmCode } from './wasmCode'

// The one place that knows where each kind keeps its code: a lambda's is its mock, standing in for
// the host's lambda; a code block's is its own, run every time.

/** The kinds holding AssemblyScript built to Wasm. */
export type CodeBlockKind = HostDynamicBlockKind | WasmDynamicBlockKind

export function holdsCode(kind: BlockKind): kind is CodeBlockKind {
  return kind.kind === 'HostDynamicBlock' || kind.kind === 'WasmDynamicBlock'
}

export function wasmCodeOf(kind: CodeBlockKind): WasmCode {
  switch (kind.kind) {
    case 'HostDynamicBlock':
      return {
        source: kind.mockSource,
        sourceSha256: kind.mockSourceSha256,
        wasm: kind.mockWasm,
      }
    case 'WasmDynamicBlock':
      return {
        source: kind.calculateSource,
        sourceSha256: kind.calculateSourceSha256,
        wasm: kind.calculateWasm,
      }
  }
}

/** Puts `code` in the block: its source, the source's SHA-256 and its Wasm together. */
export function storeWasmCode(kind: CodeBlockKind, code: WasmCode): void {
  switch (kind.kind) {
    case 'HostDynamicBlock':
      kind.mockSource = code.source
      kind.mockSourceSha256 = code.sourceSha256
      kind.mockWasm = code.wasm
      return
    case 'WasmDynamicBlock':
      kind.calculateSource = code.source
      kind.calculateSourceSha256 = code.sourceSha256
      kind.calculateWasm = code.wasm
      return
  }
}
