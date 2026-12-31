use wasmi::{Config, Engine, EnforcedLimits, Linker, Module, Store, StoreLimits, StoreLimitsBuilder, Val};

struct WasmDynamicBlock {
    wasm_runtime: WasmService
}

impl WasmDynamicBlock {
    pub fn new(wasm_runtime: WasmS) -> Self {
        wasm_runtime: WasmService::new()
    }
}

impl BlockTrait for WasmDynamicBlock {
    fn run(&self, inputs: HashMap<InputId, InputValue>) -> Output {

    }
}