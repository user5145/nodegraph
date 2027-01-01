use crate::InputId;
use crate::domain::variables::Variables;
use crate::vo::NodeResult;
use super::block_input::BlockInput;

/// `variables` is the copy the block sees; they're kept out of `inputs`, which blocks read by
/// position.
pub(crate) trait BlockTrait {
    fn run(&self, inputs: &[BlockInput], variables: &Variables) -> NodeResult;

    /// What's wrong with this block reading `input`, each message without the block's name. Blocks
    /// that accept any inputs keep this.
    fn problems(&self, _input: &[InputId]) -> Vec<String> {
        Vec::new()
    }
}
