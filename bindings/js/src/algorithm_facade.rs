use std::collections::HashMap;

use nodegraph::{
    AlgorithmDto, AlgorithmFacade as _, AlgorithmFacadeImpl, AlgorithmParamsDto, InputId, InputValueDto, RunOutcome,
    ValidationStatus,
};

use crate::host_lambda::HostLambda;
use crate::loop_limit::{LoopLimit, LoopLimitError};

/// The library as JavaScript uses it: make one per loop limit, then validate and run definitions
/// with it. It stores nothing: the caller keeps the definitions.
///
/// Only the TypeScript types check a definition's shape: at runtime a missing field isn't refused.
/// Check a definition read from a file or a URL (e.g. with zod) before passing it in.
#[derive(uniffi::Object)]
pub struct AlgorithmFacade {
    facade: AlgorithmFacadeImpl,
}

#[uniffi::export]
impl AlgorithmFacade {
    /// `maxLoopRuns` caps both a repeat loop's runs and a search loop's candidates, for every run of
    /// this instance; past it the run stops. A whole number from 0 to 4294967295.
    #[uniffi::constructor]
    pub fn new(max_loop_runs: f64) -> Result<Self, LoopLimitError> {
        let max_loop_runs = LoopLimit::try_from(max_loop_runs)?;
        Ok(Self {
            facade: AlgorithmFacadeImpl::new(*max_loop_runs),
        })
    }

    pub fn validate(&self, algorithm: AlgorithmDto) -> ValidationStatus {
        self.facade.validate(algorithm)
    }

    /// Returns all the steps, not only the final result, to make debugging easier.
    /// `hostDynamicInputs` holds the lambdas of host blocks by block name; with `mockHost`, host
    /// blocks run their mock Wasm instead.
    pub fn run(
        &self,
        algorithm: AlgorithmDto,
        variables: HashMap<InputId, InputValueDto>,
        host_dynamic_inputs: HashMap<InputId, Box<dyn HostLambda>>,
        mock_host: bool,
    ) -> RunOutcome {
        let host_dynamic_inputs = host_dynamic_inputs
            .into_iter()
            .map(|(block, lambda)| (block, lambda.into_host_dynamic_input()))
            .collect();
        self.facade.run(algorithm, &AlgorithmParamsDto { variables, host_dynamic_inputs }, mock_host)
    }
}
