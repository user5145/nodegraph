use std::collections::HashMap;

use nodegraph as lib;
use serde::Deserialize;
use tsify::Tsify;

use crate::host_lambda::HostLambda;
use crate::input_value_dto::InputValueDto;
use crate::vo::InputId;

/// What one run needs besides the definition: the inputs and lambdas it reads. A definition never
/// stores these.
#[derive(Tsify, Deserialize)]
#[tsify(hashmap_as_object)]
#[serde(rename_all = "camelCase")]
pub struct AlgorithmParamsDto {
    variables: HashMap<InputId, InputValueDto>,
    #[tsify(type = "Record<InputId, HostDynamicInput>")]
    host_dynamic_inputs: HashMap<InputId, HostLambda>,
}

impl From<AlgorithmParamsDto> for lib::AlgorithmParamsDto {
    fn from(params: AlgorithmParamsDto) -> Self {
        Self {
            variables: params.variables.into_iter().map(|(id, value)| (id.into(), value.into())).collect(),
            host_dynamic_inputs: params
                .host_dynamic_inputs
                .into_iter()
                .map(|(block, lambda)| (block.into(), lambda.into()))
                .collect(),
        }
    }
}
