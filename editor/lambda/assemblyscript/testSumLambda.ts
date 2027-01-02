import { InputId, InputValue, Result } from './nodegraph'

// Test lambda, built into lib/tests/fixtures/assemblyscript_sum.wasm: adds the values named a and
// b, or fails naming the one it doesn't get.
export function calculate(inputs: Map<InputId, InputValue>): Result {
  if (!inputs.has('a')) return Result.error('no value named a')
  if (!inputs.has('b')) return Result.error('no value named b')
  return Result.ok(InputValue.number(inputs.get('a').asNumber() + inputs.get('b').asNumber()))
}
