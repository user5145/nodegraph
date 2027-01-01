use crate::vo::NodeResult;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

pub(crate) struct MultiplyBlock;

impl BlockTrait for MultiplyBlock {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult {
        todo!()
    }
}
