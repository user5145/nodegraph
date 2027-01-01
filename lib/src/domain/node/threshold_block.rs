use crate::vo::NodeResult;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

pub(crate) struct ThresholdBlock {
    value: f64,
}

impl ThresholdBlock {
    pub(crate) fn new(value: f64) -> Self {
        Self { value }
    }
}

impl BlockTrait for ThresholdBlock {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult {
        todo!()
    }
}
