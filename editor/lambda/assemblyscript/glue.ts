// AssemblyScript: the lambda WIT world (lib/wit/lambda.wit) as the library calls it, a core module
// following the canonical ABI with UTF-8 strings:
//   calculate: func(inputs: list<input>) -> result<input-value, string>
// It reads the inputs into a Map, runs the lambda's own `calculate` and writes its answer back.
// The compile entry: only what this file exports becomes the module's exports.
// Layouts, as the library reads and writes them (lib/src/wasm_service/canonical_abi.rs):
//   string       pointer u32 at 0, byte length u32 at 4           8 bytes
//   input-value  case u8 at 0, a number-value's f64 at 8          16 bytes, aligned to 8
//   input        id (string) at 0, value (input-value) at 8       24 bytes, aligned to 8
//   result       case u8 at 0 (0 ok, 1 error), payload at 8       24 bytes, aligned to 8
import { calculate as lambdaCalculate } from './lambda'
import { InputId, InputValue } from './nodegraph'

const INPUT_SIZE: usize = 24
const RESULT_SIZE: usize = 24
const NUMBER_VALUE: u8 = 0
const OK: u8 = 0
const ERROR: u8 = 1

/** The canonical ABI's allocator: the library writes the inputs into memory it gets here. */
export function cabi_realloc(oldPtr: usize, oldSize: usize, align: usize, newSize: usize): usize {
  // a zero-byte block needs no memory, only a well-aligned address
  if (newSize == 0) return align
  // heap blocks are 16-byte aligned: enough for every alignment the world uses (8 at most)
  return oldPtr == 0 ? heap.alloc(newSize) : heap.realloc(oldPtr, newSize)
}

export function calculate(inputsPtr: usize, inputsLength: u32): usize {
  const answer = lambdaCalculate(readInputs(inputsPtr, inputsLength))
  const result = heap.alloc(RESULT_SIZE)
  const value = answer.value
  if (value != null) {
    store<u8>(result, OK, 0)
    writeValue(result + 8, value)
  } else {
    store<u8>(result, ERROR, 0)
    writeString(result + 8, answer.error != null ? <string>answer.error : '')
  }
  return result
}

/** Runs once the library has read the result: frees it, and the error string it points at. */
export function cabi_post_calculate(result: usize): void {
  if (load<u8>(result, 0) == ERROR && load<u32>(result, 12) != 0)
    heap.free(<usize>load<u32>(result, 8))
  heap.free(result)
}

/** The inputs as a Map by id; frees the memory the library wrote them into, which the call owns. */
function readInputs(inputsPtr: usize, inputsLength: u32): Map<InputId, InputValue> {
  const inputs = new Map<InputId, InputValue>()
  for (let i: u32 = 0; i < inputsLength; i++) {
    const input = inputsPtr + <usize>i * INPUT_SIZE
    const idPtr = <usize>load<u32>(input, 0)
    const idLength = <usize>load<u32>(input, 4)
    inputs.set(String.UTF8.decodeUnsafe(idPtr, idLength), readValue(input + 8))
    if (idLength != 0) heap.free(idPtr)
  }
  if (inputsLength != 0) heap.free(inputsPtr)
  return inputs
}

function readValue(at: usize): InputValue {
  // the library sends only the cases the world has
  if (load<u8>(at, 0) != NUMBER_VALUE) unreachable()
  return InputValue.number(load<f64>(at, 8))
}

function writeValue(at: usize, value: InputValue): void {
  store<u8>(at, NUMBER_VALUE, 0)
  store<f64>(at, value.asNumber(), 8)
}

function writeString(at: usize, text: string): void {
  const bytes = String.UTF8.encode(text)
  const length = <usize>bytes.byteLength
  const copy: usize = length == 0 ? 1 : heap.alloc(length)
  memory.copy(copy, changetype<usize>(bytes), length)
  store<u32>(at, <u32>copy, 0)
  store<u32>(at, <u32>length, 4)
}

// Stands in for AssemblyScript's env.abort import, which the library doesn't grant (the compiler is
// told so with --use abort=glue/lambdaAbort): a failed assertion or a missing Map key stops the
// lambda, and the run reports its Wasm failed.
function lambdaAbort(
  message: string | null,
  fileName: string | null,
  line: u32,
  column: u32,
): void {
  unreachable()
}
