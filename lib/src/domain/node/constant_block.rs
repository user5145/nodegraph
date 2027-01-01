use crate::{InputId, InputValueDto};
use crate::vo::NodeResult;
use crate::domain::variables::Variables;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

/// A value fixed in the definition. It reads nothing.
pub(crate) struct ConstantBlock {
    value: f64,
}

impl ConstantBlock {
    pub(crate) fn new(value: f64) -> Self {
        Self { value }
    }
}

impl BlockTrait for ConstantBlock {
    fn run(&self, _inputs: &[BlockInput], _variables: &Variables) -> NodeResult {
        NodeResult::Success(InputValueDto::NumberValue(self.value))
    }

    fn problems(&self, input: &[InputId]) -> Vec<String> {
        let mut problems = Vec::new();
        if !input.is_empty() {
            problems.push("a constant reads nothing, so input must be empty".to_string());
        }
        if !self.value.is_finite() {
            problems.push("its value isn't a number".to_string());
        }
        problems
    }
}
