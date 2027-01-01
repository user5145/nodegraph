use std::collections::HashMap;
use crate::{InputId, InputValueDto};

/// A function the host runs on the library's behalf: it gets inputs by name and returns one value.
pub type HostDynamicInput = Box<fn(inputs: HashMap<InputId, InputValueDto>) -> InputValueDto>;

/// What one run needs besides the saved definition: which version to run, and the inputs and
/// lambdas it reads. A definition never stores these.
pub struct AlgorithmParamsDto {
    pub variables: HashMap<InputId, InputValueDto>,
    pub host_dynamic_inputs: HashMap<InputId, HostDynamicInput>
}