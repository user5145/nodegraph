use crate::vo::NodeResult;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

pub(crate) struct ConstantBlock {
    value: f64,
}

impl ConstantBlock {
    pub(crate) fn new(value: f64) -> Self {
        Self { value }
    }
}

impl BlockTrait for ConstantBlock {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult {
        todo!()
    }
}
