use wasmi::{Config, Engine, EnforcedLimits, Linker, Module, Store, StoreLimits, StoreLimitsBuilder, Val};

struct WasmDynamicBlock {
    wasmRuntime: Engine
}

impl WasmDynamicBlock {
    pub fn new(wasmRuntime: Engine) -> Self {

    }
}

impl BlockTrait for WasmDynamicBlock {
    fn run(&self, inputs: HashMap<InputId, InputValue>) -> Output {

    }
}