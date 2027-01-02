use wasmi::{Instance, Memory, Store, StoreLimits, TypedFunc};

use crate::InputValueDto;
use crate::lambda_input::LambdaInput;
use crate::printable_text::PrintableText;

/// What a Wasm lambda answered: its value, or why it couldn't work one out (`result<input-value,
/// string>` in the lambda WIT world).
pub(crate) type LambdaAnswer = Result<InputValueDto, String>;

/// The canonical ABI of the lambda WIT world (`wit/lambda.wit`) on one instance: writes the inputs
/// into the module's memory through its `cabi_realloc`, calls `calculate` and reads the answer back.
/// wasmi runs core modules, not components, so this does by hand what a component runtime would.
///
/// Threat model: the module is untrusted. Every pointer, length and case it hands back is checked
/// before anything is read, where the canonical ABI traps, so a module breaking the ABI fails its
/// own call and never reaches outside its memory. Its error text is capped, then cleaned before
/// anyone sees it. Strings are UTF-8 both ways. Only the world's types are handled: a new kind of
/// value is one more case in `value_bytes` and `read_value`, plus its case in the WIT.
///
/// Canonical ABI docs: https://github.com/WebAssembly/component-model/blob/main/design/mvp/CanonicalABI.md
pub(crate) struct CanonicalAbi {
    memory: Memory,
    realloc: TypedFunc<(i32, i32, i32, i32), i32>,
    calculate: TypedFunc<(i32, i32), i32>,
    post_return: Option<TypedFunc<i32, ()>>,
}

impl CanonicalAbi {
    // Layouts, from the docs: a string is a pointer and a length (8 bytes, aligned to 4); a record
    // places each field with "s = align_to(s, alignment(cx, f.t))"; a variant is "represented by
    // the smallest integer covering the number of cases in the variant", its payload after it at
    // "ptr = align_to(ptr, max_case_alignment(cx, cases))"; and a result is
    // "VariantType([ CaseType("ok", ok), CaseType("error", err) ])".
    /// `input`: its id (string) at 0, its value at 8.
    const INPUT_SIZE: usize = 24;
    /// `input-value`: the case at 0, a number-value's f64 at 8.
    const VALUE_SIZE: usize = 16;
    const VALUE_ALIGN: u32 = 8;
    const NUMBER_VALUE: u8 = 0;
    // "MAX_FLAT_RESULTS = 1", and "When there are too many flat values, in general, a single `i32`
    // pointer can be passed instead (pointing to a tuple in linear memory)": calculate returns
    // where its result is.
    /// `result<input-value, string>`: the case at 0, the value or the error at 8.
    const RESULT_SIZE: usize = 24;
    const RESULT_ALIGN: u32 = 8;
    const PAYLOAD_OFFSET: usize = 8;
    const OK: u8 = 0;
    const ERROR: u8 = 1;
    /// Stricter than the docs' MAX_STRING_BYTE_LENGTH: an error is a sentence for people.
    const MAX_ERROR_BYTES: usize = 4096;
    /// As a problem in a definition is shown.
    const MAX_ERROR_CHARS: usize = 300;

    /// Finds the exports the world needs, with the core signatures the canonical ABI gives them.
    pub(crate) fn new(instance: &Instance, store: &Store<StoreLimits>) -> Result<Self, String> {
        let memory = instance.get_memory(store, "memory").ok_or("it exports no memory named memory")?;
        let realloc = instance
            .get_typed_func(store, "cabi_realloc")
            .map_err(|_| "it exports no cabi_realloc(i32, i32, i32, i32) -> i32".to_string())?;
        let calculate = instance
            .get_typed_func(store, "calculate")
            .map_err(|_| "it exports no calculate(i32, i32) -> i32, as the lambda WIT world gives it".to_string())?;
        let post_return = match instance.get_func(store, "cabi_post_calculate") {
            Some(func) => Some(func.typed(store).map_err(|_| "its cabi_post_calculate isn't (i32) -> ()".to_string())?),
            None => None,
        };
        Ok(Self { memory, realloc, calculate, post_return })
    }

    /// Calls `calculate` with `inputs`. An error is the module breaking the ABI or trapping (out of
    /// fuel included); the lambda's own answer, a value or its reason, is the `LambdaAnswer`.
    pub(crate) fn call(&self, store: &mut Store<StoreLimits>, inputs: &[LambdaInput]) -> Result<LambdaAnswer, String> {
        let (list, count) = self.write_inputs(store, inputs)?;
        let result = self.calculate.call(&mut *store, (list, count)).map_err(|error| error.to_string())?;
        let answer = self.read_answer(store, result)?;
        // Docs: the post-return "function can free any associated allocations."
        if let Some(post_return) = &self.post_return {
            post_return.call(&mut *store, result).map_err(|error| error.to_string())?;
        }
        Ok(answer)
    }

    /// Stores `inputs` as a `list<input>`: each id through `cabi_realloc`, then the list itself.
    /// Returns where the list is and how many inputs it holds, as core Wasm passes them.
    fn write_inputs(&self, store: &mut Store<StoreLimits>, inputs: &[LambdaInput]) -> Result<(i32, i32), String> {
        let mut list = Vec::with_capacity(inputs.len() * Self::INPUT_SIZE);
        for input in inputs {
            let id = input.id.as_bytes();
            let at = self.allocate(store, 1, id.len())?;
            self.write(store, at, id)?;
            list.extend_from_slice(&at.to_le_bytes());
            list.extend_from_slice(&self.wasm_length(id.len())?.to_le_bytes());
            list.extend_from_slice(&self.value_bytes(&input.value));
        }
        let at = self.allocate(store, Self::VALUE_ALIGN, list.len())?;
        self.write(store, at, &list)?;
        // Core Wasm carries a pointer or a length as an i32 holding the u32's bits.
        Ok((at as i32, self.wasm_length(inputs.len())? as i32))
    }

    /// One `input-value`, laid out as the canonical ABI stores it.
    fn value_bytes(&self, value: &InputValueDto) -> [u8; Self::VALUE_SIZE] {
        let mut bytes = [0; Self::VALUE_SIZE];
        match value {
            InputValueDto::NumberValue(number) => {
                bytes[0] = Self::NUMBER_VALUE;
                bytes[8..16].copy_from_slice(&number.to_le_bytes());
            }
        }
        bytes
    }

    /// Reads the `result<input-value, string>` calculate left at `result`.
    fn read_answer(&self, store: &Store<StoreLimits>, result: i32) -> Result<LambdaAnswer, String> {
        let at = result as u32;
        // Docs: "trap_if(ptr != align_to(ptr, alignment(cx, tuple_type)))"
        if !at.is_multiple_of(Self::RESULT_ALIGN) {
            return Err(format!("calculate returned {at}, which isn't {}-aligned", Self::RESULT_ALIGN));
        }
        let bytes = self.read(store, at, Self::RESULT_SIZE)?;
        let payload = &bytes[Self::PAYLOAD_OFFSET..];
        match bytes[0] {
            Self::OK => Ok(Ok(self.read_value(payload)?)),
            Self::ERROR => Ok(Err(self.read_error(store, payload)?)),
            // Docs: "trap_if(case_index >= len(cases))"
            case => Err(format!("calculate returned result case {case}, which doesn't exist")),
        }
    }

    fn read_value(&self, bytes: &[u8]) -> Result<InputValueDto, String> {
        match bytes[0] {
            Self::NUMBER_VALUE => Ok(InputValueDto::NumberValue(f64::from_le_bytes(self.eight_bytes(&bytes[8..16])))),
            case => Err(format!("calculate returned input-value case {case}, which doesn't exist")),
        }
    }

    /// The error string `bytes` points at: capped before it's read, then cleaned for showing.
    fn read_error(&self, store: &Store<StoreLimits>, bytes: &[u8]) -> Result<String, String> {
        let at = u32::from_le_bytes(self.four_bytes(&bytes[0..4]));
        let length = u32::from_le_bytes(self.four_bytes(&bytes[4..8])) as usize;
        if length > Self::MAX_ERROR_BYTES {
            return Err(format!("calculate returned an error of {length} bytes; the limit is {}", Self::MAX_ERROR_BYTES));
        }
        let text = String::from_utf8(self.read(store, at, length)?).map_err(|_| "calculate returned an error that isn't UTF-8".to_string())?;
        Ok(PrintableText::new(&text, Self::MAX_ERROR_CHARS).into_string())
    }

    /// `size` bytes aligned to `align` from the module's `cabi_realloc`, asked for as the docs'
    /// "self.reallocate(0, 0, alignment, byte_length)" does and checked as it checks them.
    fn allocate(&self, store: &mut Store<StoreLimits>, align: u32, size: usize) -> Result<u32, String> {
        let size = self.wasm_length(size)?;
        let at = self.realloc.call(&mut *store, (0, 0, align as i32, size as i32)).map_err(|error| error.to_string())? as u32;
        // Docs: "trap_if(ptr != align_to(ptr, alignment))"
        if !at.is_multiple_of(align) {
            return Err(format!("cabi_realloc returned {at}, which isn't {align}-aligned"));
        }
        self.check_bounds(store, at, size as usize)?;
        Ok(at)
    }

    fn write(&self, store: &mut Store<StoreLimits>, at: u32, bytes: &[u8]) -> Result<(), String> {
        let start = self.check_bounds(store, at, bytes.len())?;
        self.memory.data_mut(&mut *store)[start..start + bytes.len()].copy_from_slice(bytes);
        Ok(())
    }

    fn read(&self, store: &Store<StoreLimits>, at: u32, length: usize) -> Result<Vec<u8>, String> {
        let start = self.check_bounds(store, at, length)?;
        Ok(self.memory.data(store)[start..start + length].to_vec())
    }

    /// Where `length` bytes at `at` start, once they're known to lie inside the memory as it is
    /// now: calls into the module can grow it. Docs: "trap_if(ptr + byte_length > len(cx.opts.memory))"
    fn check_bounds(&self, store: &Store<StoreLimits>, at: u32, length: usize) -> Result<usize, String> {
        let size = self.memory.data(store).len();
        let start = at as usize;
        match start.checked_add(length) {
            Some(end) if end <= size => Ok(start),
            _ => Err(format!("{length} bytes at {at} lie outside its {size}-byte memory")),
        }
    }

    /// A length the module can be given: a u32, as its pointers are.
    fn wasm_length(&self, length: usize) -> Result<u32, String> {
        u32::try_from(length).map_err(|_| format!("{length} bytes don't fit a Wasm length"))
    }

    fn four_bytes(&self, bytes: &[u8]) -> [u8; 4] {
        let mut four = [0; 4];
        four.copy_from_slice(bytes);
        four
    }

    fn eight_bytes(&self, bytes: &[u8]) -> [u8; 8] {
        let mut eight = [0; 8];
        eight.copy_from_slice(bytes);
        eight
    }
}
