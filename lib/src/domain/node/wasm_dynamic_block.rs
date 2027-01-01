use crate::InputValueDto;
use crate::vo::NodeResult;
use crate::wasm_service::WasmService;
use crate::domain::variables::Variables;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

/// Passes its inputs, in order, to its Wasm lambda's `calculate` and takes back one number. The
/// lambda's globals carry over from one call to the next for the whole run, loops included, and no
/// other block sees them. Also stands in for a host block when the run mocks the host, running its
/// mock Wasm instead.
pub(crate) struct WasmDynamicBlock {
    wasm_runtime: WasmService,
}

impl WasmDynamicBlock {
    /// `wasm` is the lambda's module, as Wasm bytes or Wasm text.
    pub(crate) fn new(wasm: &[u8]) -> Result<Self, String> {
        let wasm_runtime = WasmService::new(wasm).map_err(|reason| format!("its Wasm can't run: {reason}"))?;
        Ok(Self { wasm_runtime })
    }
}

impl BlockTrait for WasmDynamicBlock {
    /// A result that isn't a finite number is an error: thresholds and tables can't compare NaN.
    fn run(&self, inputs: &[BlockInput], _variables: &Variables) -> NodeResult {
        let numbers: Vec<f64> = inputs.iter().map(|input| input.value.number()).collect();
        match self.wasm_runtime.run(&numbers) {
            Ok(value) if value.is_finite() => NodeResult::Success(InputValueDto::NumberValue(value)),
            Ok(value) => NodeResult::Error { reason: format!("its Wasm returned {value}, which isn't a number") },
            Err(reason) => NodeResult::Error { reason: format!("its Wasm failed: {reason}") },
        }
    }
}
