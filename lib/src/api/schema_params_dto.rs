use std::collections::HashMap;
use crate::{InputId, InputValueDto};

/// What one run needs besides the saved definition: which version to run, and the inputs and
/// lambdas it reads. A definition never stores these.
pub struct AlgorithmParamsDto {
    pub variables: HashMap<InputId, InputValueDto>,
    pub host_dynamic_inputs: HashMap<InputId, Box<fn(inputs: HashMap<InputId, InputValueDto>) -> InputValueDto>>
}