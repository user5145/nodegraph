/**
 * Whether a lambda's mock Wasm was built from the code the block holds: `out of date` when the code
 * changed since, or when the module came from anywhere else.
 */
export type MockStatus = 'built' | 'not built' | 'out of date'
