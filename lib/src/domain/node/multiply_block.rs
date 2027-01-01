use crate::{InputId, InputValueDto};
use crate::vo::NodeResult;
use crate::domain::variables::Variables;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

/// The product of every input, each counted as often as it is listed.
pub(crate) struct MultiplyBlock;

impl BlockTrait for MultiplyBlock {
    fn run(&self, inputs: &[BlockInput], _variables: &Variables) -> NodeResult {
        NodeResult::Success(InputValueDto::NumberValue(inputs.iter().map(|input| input.value.number()).product()))
    }

    fn problems(&self, input: &[InputId]) -> Vec<String> {
        if input.is_empty() { vec!["a product needs at least one input".to_string()] } else { Vec::new() }
    }
}
