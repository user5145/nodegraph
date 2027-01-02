/**
 * Whether a block's Wasm was built from the code it holds: `out of date` when the code changed
 * since, or when the module came from anywhere else.
 */
export type CodeStatus = 'built' | 'not built' | 'out of date'
