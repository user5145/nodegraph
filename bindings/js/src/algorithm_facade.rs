use std::collections::HashMap;

use nodegraph::{
    AlgorithmDto, AlgorithmFacade as _, AlgorithmFacadeImpl, AlgorithmParamsDto, HashSha256, HashStrategy, InputId,
    InputValueDto, JsonDto, JsonError, JsonService, RunOutcome, ValidationStatus,
};

use crate::host_lambda::HostLambda;
use crate::loop_limit::{LoopLimit, LoopLimitError};

/// The library as JavaScript uses it: make one per loop limit, then validate and run definitions
/// with it. It stores nothing: the caller keeps the definitions.
///
/// A definition from a file or a URL should come in as its JSON (`validateJson`, `runJson`): the
/// library refuses any field that is missing or of the wrong type. One built in TypeScript is
/// checked by its types only: at runtime a missing field isn't refused.
#[derive(uniffi::Object)]
pub struct AlgorithmFacade {
    facade: AlgorithmFacadeImpl,
    json_service: JsonService,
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
            json_service: JsonService,
        })
    }

    /// `validate` for the definition's JSON, as the editor exports it; throws when it doesn't read.
    pub fn validate_json(&self, algorithm: JsonDto) -> Result<ValidationStatus, JsonError> {
        let algorithm = self.json_service.from_json(&algorithm)?;
        Ok(self.validate(algorithm))
    }

    pub fn validate(&self, algorithm: AlgorithmDto) -> ValidationStatus {
        self.facade.validate(algorithm)
    }

    /// `run` for the definition's JSON, as the editor exports it; throws when it doesn't read.
    pub fn run_json(
        &self,
        algorithm: JsonDto,
        variables: HashMap<InputId, InputValueDto>,
        host_dynamic_inputs: HashMap<InputId, Box<dyn HostLambda>>,
        wasm_hashes: HashMap<InputId, HashSha256>,
        hash_strategy: HashStrategy,
        mock_host: bool,
    ) -> Result<RunOutcome, JsonError> {
        let algorithm = self.json_service.from_json(&algorithm)?;
        Ok(self.run(algorithm, variables, host_dynamic_inputs, wasm_hashes, hash_strategy, mock_host))
    }

    /// Returns all the steps, not only the final result, to make debugging easier.
    /// `hostDynamicInputs` holds the lambdas of host blocks by block name; with `mockHost`, host
    /// blocks run their mock Wasm instead. `wasmHashes` holds the SHA-256 each block's Wasm must
    /// match, checked as `hashStrategy` says.
    pub fn run(
        &self,
        algorithm: AlgorithmDto,
        variables: HashMap<InputId, InputValueDto>,
        host_dynamic_inputs: HashMap<InputId, Box<dyn HostLambda>>,
        wasm_hashes: HashMap<InputId, HashSha256>,
        hash_strategy: HashStrategy,
        mock_host: bool,
    ) -> RunOutcome {
        let host_dynamic_inputs = host_dynamic_inputs
            .into_iter()
            .map(|(block, lambda)| (block, lambda.into_host_dynamic_input()))
            .collect();
        let params = AlgorithmParamsDto { variables, host_dynamic_inputs, wasm_hashes, hash_strategy };
        self.facade.run(algorithm, &params, mock_host)
    }
}
