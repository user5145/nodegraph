use crate::vo::NodeResult;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

pub(crate) struct SumBlock;

impl BlockTrait for SumBlock {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult {
        todo!()
    }
}
