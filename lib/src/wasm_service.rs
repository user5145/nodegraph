use std::cell::RefCell;

use wasmi::{Config, Engine, EnforcedLimits, Func, Linker, Module, Store, StoreLimits, StoreLimitsBuilder, Val, ValType};

/// Runs one Wasm lambda (MoonBit or any other language), on the backend and in the browser alike.
/// It keeps a single instance, so whatever the module leaves in its globals and memory, its next
/// call sees; every other lambda has its own store, so no lambda sees another's.
///
/// Threat model: the module comes from whoever wrote the definition, so it's untrusted code. It
/// gets no imports, so it reaches nothing outside its own memory. Every call, and its start
/// function, gets a fuel budget, so it can't run forever. Its memory, tables and instances are
/// capped, and its bytes are capped and compiled under strict limits before any of it runs.
/// Not covered: timing side channels, and the numbers it returns, which are as untrusted as it is.
pub(crate) struct WasmService {
    /// Blocks run through `&self`, but every call may change the instance's state.
    store: RefCell<Store<StoreLimits>>,
    calculate: Func,
}

impl WasmService {
    const EXPORTED_FUNCTION: &'static str = "calculate";
    const MAX_WASM_BYTES: usize = 4 * 1024 * 1024;
    const MAX_MEMORY_BYTES: usize = 16 * 1024 * 1024;
    const MAX_TABLE_ELEMENTS: usize = 10_000;
    const FUEL_PER_CALL: u64 = 10_000_000;

    /// `wasm` is a module as Wasm bytes or Wasm text. It must import nothing and export
    /// `calculate`, taking only f64 parameters and returning one f64.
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
        let calculate = instance
            .get_func(&store, Self::EXPORTED_FUNCTION)
            .ok_or_else(|| format!("it exports no {} function", Self::EXPORTED_FUNCTION))?;
        let signature = calculate.ty(&store);
        if !signature.params().iter().all(|param| *param == ValType::F64) || signature.results() != [ValType::F64] {
            return Err(format!("{} must take only f64 parameters and return one f64", Self::EXPORTED_FUNCTION));
        }
        Ok(Self { store: RefCell::new(store), calculate })
    }

    /// Calls `calculate` with `inputs` in order, on a fresh fuel budget.
    pub(crate) fn run(&self, inputs: &[f64]) -> Result<f64, String> {
        let mut store = self.store.try_borrow_mut().map_err(|_| "the module is already running".to_string())?;
        store.set_fuel(Self::FUEL_PER_CALL).map_err(|error| error.to_string())?;
        let params: Vec<Val> = inputs.iter().map(|input| Val::from(*input)).collect();
        let mut results = [Val::from(0.0_f64)];
        self.calculate.call(&mut *store, &params, &mut results).map_err(|error| error.to_string())?;
        let [result] = results;
        result.f64().map(f64::from).ok_or_else(|| format!("{} returned no f64", Self::EXPORTED_FUNCTION))
    }
}

#[cfg(test)]
mod tests {
    use super::WasmService;

    const DOUBLE: &str = r#"(module
        (func (export "calculate") (param f64) (result f64)
            local.get 0 f64.const 2 f64.mul))"#;

    /// Adds one to its own global and returns it.
    const COUNTER: &str = r#"(module
        (global $count (mut f64) (f64.const 0))
        (func (export "calculate") (result f64)
            global.get $count f64.const 1 f64.add global.set $count
            global.get $count))"#;

    #[test]
    fn given_a_doubling_module_when_called_then_it_returns_twice_its_input() {
        // given
        let double = WasmService::new(DOUBLE.as_bytes()).expect("the module loads");

        // when
        let result = double.run(&[21.0]);

        // then
        assert_eq!(result, Ok(42.0));
    }

    #[test]
    fn given_a_module_with_a_global_when_called_again_then_it_sees_what_the_last_call_left() {
        // given
        let counter = WasmService::new(COUNTER.as_bytes()).expect("the module loads");

        // when
        let results: Vec<Result<f64, String>> = (0..3).map(|_| counter.run(&[])).collect();

        // then
        assert_eq!(results, vec![Ok(1.0), Ok(2.0), Ok(3.0)]);
    }

    #[test]
    fn given_two_lambdas_from_the_same_module_when_one_is_called_then_the_other_keeps_its_own_global() {
        // given
        let first = WasmService::new(COUNTER.as_bytes()).expect("the module loads");
        let second = WasmService::new(COUNTER.as_bytes()).expect("the module loads");

        // when
        let _ = first.run(&[]);
        let _ = first.run(&[]);
        let result = second.run(&[]);

        // then
        assert_eq!(result, Ok(1.0));
    }

    #[test]
    fn given_an_endless_loop_when_called_then_it_runs_out_of_fuel() {
        // given
        let endless = WasmService::new(br#"(module (func (export "calculate") (result f64) (loop (br 0)) f64.const 0))"#)
            .expect("the module loads");

        // when
        let result = endless.run(&[]);

        // then
        assert!(result.is_err_and(|error| error.contains("fuel")));
    }

    #[test]
    fn given_a_module_that_imports_anything_when_loaded_then_it_is_refused() {
        // given
        let wasm = br#"(module (import "env" "read_file" (func)) (func (export "calculate") (result f64) f64.const 0))"#;

        // when
        let loaded = WasmService::new(wasm);

        // then
        assert!(loaded.is_err());
    }

    #[test]
    fn given_a_module_asking_for_more_memory_than_the_cap_when_loaded_then_it_is_refused() {
        // given: 1000 pages of 64 KiB, far above the 16 MiB cap
        let wasm = br#"(module (memory 1000) (func (export "calculate") (result f64) f64.const 0))"#;

        // when
        let loaded = WasmService::new(wasm);

        // then
        assert!(loaded.is_err());
    }

    #[test]
    fn given_a_calculate_returning_an_integer_when_loaded_then_it_is_refused() {
        // given
        let wasm = br#"(module (func (export "calculate") (result i32) i32.const 1))"#;

        // when
        let loaded = WasmService::new(wasm);

        // then
        assert!(loaded.is_err_and(|error| error.contains("return one f64")));
    }
}
