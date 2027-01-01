use wasmi::{Engine, Module};

/// Runs one compiled Wasm lambda (MoonBit or any other language), on the backend and in the
/// browser alike. The code is untrusted: it must get no imports and run under fuel and memory caps.
pub(crate) struct WasmService {
    engine: Engine,
    module: Module,
}

impl WasmService {
    /// `wasm` is a compiled module's bytes, not text format.
    pub(crate) fn new(wasm: &[u8]) -> Result<Self, String> {
        todo!()
    }

    pub(crate) fn run(&self, inputs: &[f64]) -> Result<f64, String> {
        todo!()
    }
}
