use crate::vo::NodeResult;
use crate::wasm_service::WasmService;
use crate::domain::variables::Variables;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;
use super::lambda_inputs::LambdaInputs;

/// Passes the variables it sees and its inputs, by id, to its Wasm lambda's `calculate` (the lambda
/// WIT world) and takes back one value, or the lambda's reason for having none. The lambda's globals
/// carry over from one call to the next for the whole run, loops included, and no other block sees
/// them. Also stands in for a host block when the run mocks the host, running its mock Wasm with
/// what the host's lambda would get.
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
    fn run(&self, inputs: &[BlockInput], variables: &Variables) -> NodeResult {
        match self.wasm_runtime.run(&LambdaInputs::of(inputs, variables).into_list()) {
            Ok(Ok(value)) if value.number().is_finite() => NodeResult::Success(value),
            Ok(Ok(value)) => NodeResult::Error { reason: format!("its Wasm returned {}, which isn't a number", value.number()) },
            Ok(Err(reason)) => NodeResult::Error { reason: format!("its lambda failed: {reason}") },
            Err(reason) => NodeResult::Error { reason: format!("its Wasm failed: {reason}") },
        }
    }
}
