use crate::{InputId, InputValueDto};
use crate::vo::NodeResult;
use crate::domain::variables::Variables;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

/// Input #0 divided by every input after it, left to right. A divisor of 0 is out of range: it
/// rules out only the candidate it happens in.
pub(crate) struct DivideBlock;

impl BlockTrait for DivideBlock {
    fn run(&self, inputs: &[BlockInput], _variables: &Variables) -> NodeResult {
        let Some((dividend, divisors)) = inputs.split_first() else {
            return NodeResult::Error { reason: "a division needs a dividend".to_string() };
        };
        let mut quotient = dividend.value.number();
        for divisor in divisors {
            let value = divisor.value.number();
            if value == 0.0 {
                return NodeResult::OutOfRange { reason: format!("divides by {}, which is 0", divisor.id) };
            }
            quotient /= value;
        }
        NodeResult::Success(InputValueDto::NumberValue(quotient))
    }

    fn problems(&self, input: &[InputId]) -> Vec<String> {
        if input.len() < 2 {
            vec!["a division needs a dividend and at least one divisor".to_string()]
        } else {
            Vec::new()
        }
    }
}
