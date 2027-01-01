use crate::InputId;
use crate::vo::NodeResult;
use super::block_input::BlockInput;

pub(crate) trait BlockTrait {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult;

    /// What's wrong with this block reading `input`, each message without the block's name. Blocks
    /// that accept any inputs keep this.
    fn problems(&self, _input: &[InputId]) -> Vec<String> {
        Vec::new()
    }
}
