use crate::vo::NodeResult;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

pub(crate) struct DivideBlock;

impl BlockTrait for DivideBlock {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult {
        todo!()
    }
}
