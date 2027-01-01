use crate::{HostDynamicInput, InputId};
use crate::vo::NodeResult;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

pub(crate) struct HostDynamicBlock {
    expected_inputs: Vec<InputId>,
    lambda: HostDynamicInput,
}

impl HostDynamicBlock {
    pub(crate) fn new(expected_inputs: Vec<InputId>, lambda: HostDynamicInput) -> Self {
        Self { expected_inputs, lambda }
    }
}

impl BlockTrait for HostDynamicBlock {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult {
        todo!()
    }
}
