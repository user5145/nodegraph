use crate::InputId;
use crate::vo::NodeResult;
use crate::wasm_service::WasmService;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

/// Also stands in for a host block when the run mocks the host, running its mock Wasm instead.
pub(crate) struct WasmDynamicBlock {
    expected_inputs: Vec<InputId>,
    wasm_runtime: WasmService,
}

impl WasmDynamicBlock {
    pub(crate) fn new(expected_inputs: Vec<InputId>, wasm_runtime: WasmService) -> Self {
        Self { expected_inputs, wasm_runtime }
    }
}

impl BlockTrait for WasmDynamicBlock {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult {
        todo!()
    }
}
