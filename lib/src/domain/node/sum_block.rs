use crate::{InputId, InputValueDto};
use crate::vo::NodeResult;
use crate::domain::variables::Variables;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

/// The total of every input, each counted as often as it is listed.
pub(crate) struct SumBlock;

impl BlockTrait for SumBlock {
    fn run(&self, inputs: &[BlockInput], _variables: &Variables) -> NodeResult {
        NodeResult::Success(InputValueDto::NumberValue(inputs.iter().map(|input| input.value.number()).sum()))
    }

    fn problems(&self, input: &[InputId]) -> Vec<String> {
        if input.is_empty() { vec!["a sum needs at least one input".to_string()] } else { Vec::new() }
    }
}
