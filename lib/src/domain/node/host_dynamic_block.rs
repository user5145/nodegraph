use crate::HostDynamicInput;
use crate::domain::variables::Variables;
use crate::vo::NodeResult;
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;
use super::lambda_inputs::LambdaInputs;

/// Hands the variables it sees and its inputs to a function the host passed for it (a lambda), by
/// name in one map: an input wins over a variable of the same name, as names resolve everywhere
/// else. When the run mocks the host, the factory builds a Wasm block from the mock instead.
pub(crate) struct HostDynamicBlock {
    lambda: HostDynamicInput,
}

impl HostDynamicBlock {
    pub(crate) fn new(lambda: HostDynamicInput) -> Self {
        Self { lambda }
    }
}

impl BlockTrait for HostDynamicBlock {
    /// A result that isn't a finite number is an error: thresholds and tables can't compare NaN.
    fn run(&self, inputs: &[BlockInput], variables: &Variables) -> NodeResult {
        match (self.lambda)(LambdaInputs::of(inputs, variables).into_map()) {
            Ok(value) if value.number().is_finite() => NodeResult::Success(value),
            Ok(value) => NodeResult::Error { reason: format!("its lambda returned {}, which isn't a number", value.number()) },
            Err(reason) => NodeResult::Error { reason: format!("its lambda failed: {reason}") },
        }
    }
}
