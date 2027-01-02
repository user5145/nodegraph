use std::collections::HashMap;

use crate::domain::variables::Variables;
use crate::lambda_input::LambdaInput;
use crate::{InputId, InputValueDto};
use super::block_input::BlockInput;

/// What a lambda gets, host or Wasm alike: the variables its block sees and the block's inputs, by
/// id. An input wins over a variable of the same name, as names resolve everywhere else.
pub(crate) struct LambdaInputs(HashMap<InputId, InputValueDto>);

impl LambdaInputs {
    pub(crate) fn of(inputs: &[BlockInput], variables: &Variables) -> Self {
        let mut values: HashMap<InputId, InputValueDto> = variables.iter().map(|(id, value)| (id.clone(), value.clone())).collect();
        values.extend(inputs.iter().map(|input| (input.id.clone(), input.value.clone())));
        Self(values)
    }

    /// As a host lambda takes them.
    pub(crate) fn into_map(self) -> HashMap<InputId, InputValueDto> {
        self.0
    }

    /// As a Wasm lambda takes them: sorted by id, so it gets them in the same order every run.
    pub(crate) fn into_list(self) -> Vec<LambdaInput> {
        let mut list: Vec<LambdaInput> = self.0.into_iter().map(|(id, value)| LambdaInput { id, value }).collect();
        list.sort_by(|left, right| left.id.as_str().cmp(right.id.as_str()));
        list
    }
}
