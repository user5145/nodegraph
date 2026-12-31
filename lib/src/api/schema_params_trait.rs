use std::collections::HashMap;
use crate::{InputId, InputValue};

/// What one run needs besides the saved definition: which version to run, and the inputs and
/// lambdas it reads. A definition never stores these.
pub struct AlgorithmParamsVO {
    pub variables: HashMap<InputId, InputValue>,
    pub host_dynamic_inputs: HashMap<InputId, Box<fn(inputs: HashMap<InputId, InputValue>) -> InputValue>>
}