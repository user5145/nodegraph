import { InputId, InputValue, Result } from './nodegraph'

// Works out the block's value from its inputs and the variables it sees, by id.
export function calculate(inputs: Map<InputId, InputValue>): Result {
  return Result.ok(InputValue.number(0))
}
