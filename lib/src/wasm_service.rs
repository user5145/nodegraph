mod canonical_abi;
#[cfg(all(test, not(target_arch = "wasm32")))]
mod wit_reference_test;

use std::cell::RefCell;

use wasmi::{Config, Engine, EnforcedLimits, Linker, Module, Store, StoreLimits, StoreLimitsBuilder};

use crate::lambda_input::LambdaInput;
use canonical_abi::CanonicalAbi;
pub(crate) use canonical_abi::LambdaAnswer;

/// Runs one Wasm lambda (AssemblyScript or any other language), on the backend and in the browser
/// alike. It keeps a single instance, so whatever the module leaves in its globals and memory, its
/// next call sees; every other lambda has its own store, so no lambda sees another's.
///
/// Threat model: the module comes from whoever wrote the definition, so it's untrusted code. It
/// gets no imports, so it reaches nothing outside its own memory. Every call, and its start
/// function, gets a fuel budget, so it can't run forever. Its memory, tables and instances are
/// capped, and its bytes are capped and compiled under strict limits before any of it runs. What
/// it hands back through memory is checked by the canonical ABI before it's read.
/// Not covered: timing side channels, and the values it returns, which are as untrusted as it is.
pub(crate) struct WasmService {
    /// Blocks run through `&self`, but every call may change the instance's state.
    store: RefCell<Store<StoreLimits>>,
    abi: CanonicalAbi,
}

impl WasmService {
    const MAX_WASM_BYTES: usize = 4 * 1024 * 1024;
    const MAX_MEMORY_BYTES: usize = 16 * 1024 * 1024;
    const MAX_TABLE_ELEMENTS: usize = 10_000;
    const FUEL_PER_CALL: u64 = 10_000_000;

    /// `wasm` is a module as Wasm bytes or Wasm text. It must import nothing and implement the
    /// lambda WIT world (`wit/lambda.wit`) as a core module.
    pub(crate) fn new(wasm: &[u8]) -> Result<Self, String> {
        if wasm.len() > Self::MAX_WASM_BYTES {
            return Err(format!("the module is {} bytes; the limit is {}", wasm.len(), Self::MAX_WASM_BYTES));
        }
        let mut config = Config::default();
        // wasmi docs: https://docs.rs/wasmi/2.0.6/wasmi/struct.Config.html#method.consume_fuel
        // "Once an execution runs out of fuel a TrapCode::OutOfFuel trap is raised."
        config.consume_fuel(true);
        // wasmi docs: https://docs.rs/wasmi/2.0.6/wasmi/struct.EnforcedLimits.html#method.strict
        // "This set of strict enforced rules can be used by Wasmi users in order to safeguard
        // themselves against malicious actors trying to attack the Wasmi compilation procedures."
        config.enforced_limits(EnforcedLimits::strict());
        let engine = Engine::new(&config);
        let module = Module::new(&engine, wasm).map_err(|error| format!("it doesn't compile: {error}"))?;
        let limits = StoreLimitsBuilder::new()
            .memory_size(Self::MAX_MEMORY_BYTES)
            .table_elements(Self::MAX_TABLE_ELEMENTS)
            .instances(1)
            .memories(1)
            .tables(1)
            .build();
        let mut store = Store::new(&engine, limits);
        store.limiter(|limits| limits);
        // wasmi docs: https://docs.rs/wasmi/2.0.6/wasmi/struct.Config.html#method.consume_fuel
        // "Use Store::set_fuel to set the remaining fuel of the Store before executing some code as
        // the Store start with no fuel." The start function runs while instantiating.
        store.set_fuel(Self::FUEL_PER_CALL).map_err(|error| error.to_string())?;
        // An empty linker grants no imports, so a module asking for any fails to instantiate.
        let instance = Linker::new(&engine)
            .instantiate_and_start(&mut store, &module)
            .map_err(|error| format!("it doesn't start: {error}"))?;
        let abi = CanonicalAbi::new(&instance, &store)?;
        Ok(Self { store: RefCell::new(store), abi })
    }

    /// Calls the lambda's `calculate` with `inputs`, on a fresh fuel budget that its
    /// `cabi_realloc`, `calculate` and `cabi_post_calculate` share. An error is the module failing;
    /// the lambda's own answer, a value or its reason, is the `LambdaAnswer`.
    pub(crate) fn run(&self, inputs: &[LambdaInput]) -> Result<LambdaAnswer, String> {
        let mut store = self.store.try_borrow_mut().map_err(|_| "the module is already running".to_string())?;
        store.set_fuel(Self::FUEL_PER_CALL).map_err(|error| error.to_string())?;
        self.abi.call(&mut store, inputs)
    }
}

#[cfg(test)]
mod tests {
    use super::{LambdaAnswer, WasmService};
    use crate::lambda_input::LambdaInput;
    use crate::{InputId, InputValueDto};

    const DOUBLE_THE_SUM: &str = include_str!("../tests/fixtures/double_the_sum.wat");
    const COUNTER: &str = include_str!("../tests/fixtures/counter.wat");
    const FAIL_WITH_FIRST_ID: &str = include_str!("../tests/fixtures/fail_with_first_id.wat");
    /// Built by the editor's AssemblyScript kit (editor/lambda/assemblyscript/testSumLambda.ts).
    const ASSEMBLYSCRIPT_SUM: &[u8] = include_bytes!("../tests/fixtures/assemblyscript_sum.wasm");

    /// A lambda of the world: memory, a cabi_realloc handing out memory from byte 1024 on, `fields`
    /// (data segments, globals) and a `calculate` running `body`, which gets $inputs and $count and
    /// leaves where its result is.
    fn lambda(fields: &str, body: &str) -> String {
        format!(
            r#"(module
                (memory (export "memory") 1)
                (global $next (mut i32) (i32.const 1024))
                (func (export "cabi_realloc") (param i32 i32 i32 i32) (result i32)
                    (local $at i32)
                    (local.set $at (i32.and (i32.add (global.get $next) (i32.const 7)) (i32.const -8)))
                    (global.set $next (i32.add (local.get $at) (local.get 3)))
                    (local.get $at))
                {fields}
                (func (export "calculate") (param $inputs i32) (param $count i32) (result i32)
                    {body}))"#
        )
    }

    /// A lambda whose cabi_realloc runs `body` (it gets the four parameters and leaves an address).
    fn lambda_allocating(body: &str) -> String {
        format!(
            r#"(module
                (memory (export "memory") 1)
                (func (export "cabi_realloc") (param i32 i32 i32 i32) (result i32) {body})
                (func (export "calculate") (param i32 i32) (result i32) (i32.const 0)))"#
        )
    }

    fn input(id: &str, value: f64) -> LambdaInput {
        LambdaInput { id: InputId::new(id), value: InputValueDto::NumberValue(value) }
    }

    fn number(value: f64) -> Result<LambdaAnswer, String> {
        Ok(Ok(InputValueDto::NumberValue(value)))
    }

    fn load(wat: &str) -> WasmService {
        WasmService::new(wat.as_bytes()).expect("the module loads")
    }

    fn failure(result: Result<LambdaAnswer, String>) -> String {
        result.expect_err("the call fails")
    }

    #[test]
    fn given_a_lambda_doubling_the_sum_when_called_then_it_returns_twice_the_sum_of_its_inputs() {
        // given
        let double = load(DOUBLE_THE_SUM);

        // when
        let result = double.run(&[input("a", 1.5), input("b", 2.25)]);

        // then
        assert_eq!(result, number(7.5));
    }

    #[test]
    fn given_a_failing_lambda_when_called_then_its_reason_comes_back_as_its_answer() {
        // given
        let failing = load(FAIL_WITH_FIRST_ID);

        // when
        let result = failing.run(&[input("ä.x", 1.0)]);

        // then
        assert_eq!(result, Ok(Err("ä.x".to_string())));
    }

    #[test]
    fn given_an_assemblyscript_lambda_when_called_then_it_reads_its_values_by_id() {
        // given: it adds the values named a and b
        let sum = WasmService::new(ASSEMBLYSCRIPT_SUM).expect("the module loads");

        // when
        let results = [sum.run(&[input("b", 2.25), input("a", 1.5)]), sum.run(&[input("a", 1.0)])];

        // then
        assert_eq!(results, [number(3.75), Ok(Err("no value named b".to_string()))]);
    }

    #[test]
    fn given_a_counter_when_called_again_then_it_sees_what_the_last_call_left() {
        // given
        let counter = load(COUNTER);

        // when
        let results: Vec<Result<LambdaAnswer, String>> = (0..3).map(|_| counter.run(&[])).collect();

        // then
        assert_eq!(results, vec![number(1.0), number(2.0), number(3.0)]);
    }

    #[test]
    fn given_two_lambdas_from_the_same_module_when_one_is_called_then_the_other_keeps_its_own_global() {
        // given
        let first = load(COUNTER);
        let second = load(COUNTER);

        // when
        let _ = first.run(&[]);
        let _ = first.run(&[]);
        let result = second.run(&[]);

        // then
        assert_eq!(result, number(1.0));
    }

    #[test]
    fn given_a_post_return_when_called_then_it_runs_after_each_call() {
        // given: calculate returns how often the post-return ran before it
        let wat = lambda(
            r#"(global $posts (mut f64) (f64.const 0))
               (func (export "cabi_post_calculate") (param i32)
                   (global.set $posts (f64.add (global.get $posts) (f64.const 1))))"#,
            r#"(i32.store8 (i32.const 0) (i32.const 0))
               (i32.store8 (i32.const 8) (i32.const 0))
               (f64.store (i32.const 16) (global.get $posts))
               (i32.const 0)"#,
        );
        let lambda = load(&wat);

        // when
        let results: Vec<Result<LambdaAnswer, String>> = (0..3).map(|_| lambda.run(&[])).collect();

        // then
        assert_eq!(results, vec![number(0.0), number(1.0), number(2.0)]);
    }

    #[test]
    fn given_an_error_with_control_characters_when_called_then_they_are_replaced() {
        // given: the error "a<BEL>b" at 100
        let wat = lambda(
            r#"(data (i32.const 100) "a\07b")"#,
            r#"(i32.store8 (i32.const 0) (i32.const 1))
               (i32.store (i32.const 8) (i32.const 100))
               (i32.store (i32.const 12) (i32.const 3))
               (i32.const 0)"#,
        );

        // when
        let result = load(&wat).run(&[]);

        // then
        assert_eq!(result, Ok(Err("a?b".to_string())));
    }

    #[test]
    fn given_an_endless_loop_when_called_then_it_runs_out_of_fuel() {
        // given
        let endless = load(&lambda("", "(loop (br 0)) (i32.const 0)"));

        // when
        let error = failure(endless.run(&[]));

        // then
        assert!(error.contains("fuel"), "{error}");
    }

    #[test]
    fn given_a_cabi_realloc_that_never_returns_when_called_then_it_runs_out_of_fuel() {
        // given
        let endless = load(&lambda_allocating("(loop (br 0)) (i32.const 0)"));

        // when
        let error = failure(endless.run(&[input("a", 1.0)]));

        // then
        assert!(error.contains("fuel"), "{error}");
    }

    #[test]
    fn given_a_cabi_realloc_handing_out_memory_it_doesnt_have_when_called_then_the_call_fails() {
        // given: one page is 65536 bytes
        let lambda = load(&lambda_allocating("(i32.const 70000)"));

        // when
        let error = failure(lambda.run(&[input("a", 1.0)]));

        // then
        assert!(error.contains("outside its 65536-byte memory"), "{error}");
    }

    #[test]
    fn given_a_cabi_realloc_handing_out_misaligned_memory_when_called_then_the_call_fails() {
        // given: the list of inputs needs 8-byte alignment
        let lambda = load(&lambda_allocating("(i32.const 1025)"));

        // when
        let error = failure(lambda.run(&[]));

        // then
        assert!(error.contains("isn't 8-aligned"), "{error}");
    }

    #[test]
    fn given_a_result_reaching_past_the_memory_when_called_then_the_call_fails() {
        // given: an aligned result whose last bytes would lie past the memory
        let lambda = load(&lambda("", "(i32.const 65528)"));

        // when
        let error = failure(lambda.run(&[]));

        // then
        assert!(error.contains("24 bytes at 65528 lie outside"), "{error}");
    }

    #[test]
    fn given_a_misaligned_result_when_called_then_the_call_fails() {
        // given
        let lambda = load(&lambda("", "(i32.const 4)"));

        // when
        let error = failure(lambda.run(&[]));

        // then
        assert!(error.contains("calculate returned 4, which isn't 8-aligned"), "{error}");
    }

    #[test]
    fn given_a_result_case_that_doesnt_exist_when_called_then_the_call_fails() {
        // given
        let lambda = load(&lambda("", "(i32.store8 (i32.const 0) (i32.const 2)) (i32.const 0)"));

        // when
        let error = failure(lambda.run(&[]));

        // then
        assert!(error.contains("result case 2"), "{error}");
    }

    #[test]
    fn given_an_input_value_case_that_doesnt_exist_when_called_then_the_call_fails() {
        // given
        let lambda = load(&lambda("", "(i32.store8 (i32.const 8) (i32.const 5)) (i32.const 0)"));

        // when
        let error = failure(lambda.run(&[]));

        // then
        assert!(error.contains("input-value case 5"), "{error}");
    }

    #[test]
    fn given_an_error_pointing_outside_memory_when_called_then_the_call_fails() {
        // given
        let lambda = load(&lambda(
            "",
            r#"(i32.store8 (i32.const 0) (i32.const 1))
               (i32.store (i32.const 8) (i32.const 65530))
               (i32.store (i32.const 12) (i32.const 100))
               (i32.const 0)"#,
        ));

        // when
        let error = failure(lambda.run(&[]));

        // then
        assert!(error.contains("100 bytes at 65530 lie outside"), "{error}");
    }

    #[test]
    fn given_an_error_longer_than_the_limit_when_called_then_it_is_refused_unread() {
        // given
        let lambda = load(&lambda(
            "",
            r#"(i32.store8 (i32.const 0) (i32.const 1))
               (i32.store (i32.const 12) (i32.const 5000))
               (i32.const 0)"#,
        ));

        // when
        let error = failure(lambda.run(&[]));

        // then
        assert!(error.contains("5000 bytes; the limit is 4096"), "{error}");
    }

    #[test]
    fn given_an_error_that_isnt_utf8_when_called_then_the_call_fails() {
        // given
        let lambda = load(&lambda(
            r#"(data (i32.const 100) "\ff")"#,
            r#"(i32.store8 (i32.const 0) (i32.const 1))
               (i32.store (i32.const 8) (i32.const 100))
               (i32.store (i32.const 12) (i32.const 1))
               (i32.const 0)"#,
        ));

        // when
        let error = failure(lambda.run(&[]));

        // then
        assert!(error.contains("isn't UTF-8"), "{error}");
    }

    #[test]
    fn given_a_calculate_taking_numbers_when_loaded_then_it_is_refused() {
        // given: the number-only calculate lambdas had before the WIT world
        let wat = r#"(module
            (memory (export "memory") 1)
            (func (export "cabi_realloc") (param i32 i32 i32 i32) (result i32) (i32.const 0))
            (func (export "calculate") (param f64) (result f64) local.get 0))"#;

        // when
        let loaded = WasmService::new(wat.as_bytes());

        // then
        assert!(loaded.is_err_and(|error| error.contains("calculate(i32, i32) -> i32")));
    }

    #[test]
    fn given_a_module_without_cabi_realloc_when_loaded_then_it_is_refused() {
        // given
        let wat = r#"(module
            (memory (export "memory") 1)
            (func (export "calculate") (param i32 i32) (result i32) (i32.const 0)))"#;

        // when
        let loaded = WasmService::new(wat.as_bytes());

        // then
        assert!(loaded.is_err_and(|error| error.contains("cabi_realloc")));
    }

    #[test]
    fn given_a_module_that_imports_anything_when_loaded_then_it_is_refused() {
        // given
        let wat = lambda("", "(i32.const 0)").replacen("(module", r#"(module (import "env" "read_file" (func))"#, 1);

        // when
        let loaded = WasmService::new(wat.as_bytes());

        // then
        assert!(loaded.is_err_and(|error| error.contains("doesn't start")));
    }

    #[test]
    fn given_a_module_asking_for_more_memory_than_the_cap_when_loaded_then_it_is_refused() {
        // given: 1000 pages of 64 KiB, far above the 16 MiB cap
        let wat = lambda("", "(i32.const 0)").replacen("(memory (export \"memory\") 1)", "(memory (export \"memory\") 1000)", 1);

        // when
        let loaded = WasmService::new(wat.as_bytes());

        // then
        assert!(loaded.is_err());
    }
}
