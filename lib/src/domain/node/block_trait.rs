use crate::vo::NodeResult;
use super::block_input::BlockInput;

pub(crate) trait BlockTrait {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult;
}
