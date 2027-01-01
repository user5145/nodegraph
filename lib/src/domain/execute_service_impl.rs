use crate::{AlgorithmDto, AlgorithmParamsDto};
use crate::vo::{RunOutcome, ValidationStatus};
use super::domain_trait::ExecuteService;
use super::algorithm_agg_root_factory::AlgorithmAggRootFactory;

pub(crate) struct ExecuteServiceImpl {
    factory: AlgorithmAggRootFactory
}

impl ExecuteServiceImpl {
    pub(crate) fn new(max_loop_runs: u32) -> Self {
        Self {
            factory: AlgorithmAggRootFactory::new(max_loop_runs),
        }
    }

    /// One problem per line of an incorrect status.
    fn rejected(&self, status: ValidationStatus) -> RunOutcome {
        let problems = match status {
            ValidationStatus::Incorrect { reason } => reason.lines().map(str::to_string).collect(),
            ValidationStatus::OK {} => Vec::new(),
        };
        RunOutcome::Rejected { problems }
    }
}

impl ExecuteService for ExecuteServiceImpl {
    /// A definition that doesn't validate is rejected before anything runs.
    fn run(&self, algorithm: AlgorithmDto, params: &AlgorithmParamsDto, mock_host: bool) -> RunOutcome {
        match self.factory.create(algorithm, &params.host_dynamic_inputs, mock_host, &params.wasm_hashes, params.hash_strategy) {
            Ok(mut aggregate) => match aggregate.validate() {
                ValidationStatus::OK {} => aggregate.run(params),
                problems => self.rejected(problems),
            },
            Err(problems) => self.rejected(problems),
        }
    }
}
