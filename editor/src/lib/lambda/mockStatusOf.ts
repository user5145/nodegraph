import type { HostDynamicBlockKind } from '$lib/editor/algorithmDefinition'
import type { MockStatus } from './mockStatus'
import { sha256Hex } from './sha256Hex'

/** Tells by the SHA-256 the last build recorded whether the mock Wasm is built from this code. */
export async function mockStatusOf(
  mock: Pick<HostDynamicBlockKind, 'mockWasm' | 'mockSource' | 'mockSourceSha256'>,
): Promise<MockStatus> {
  if (mock.mockWasm === '') return 'not built'
  return (await sha256Hex(mock.mockSource)) === mock.mockSourceSha256 ? 'built' : 'out of date'
}
