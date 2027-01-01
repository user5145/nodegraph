use crate::{AlgorithmDto, AlgorithmFacade, AlgorithmParamsDto};
use crate::domain::{ExecuteService, ExecuteServiceImpl, ValidateService, ValidateServiceImpl};
use crate::vo::{RunOutcome, ValidationStatus};

/// The library as hosts use it: make one per loop limit, then validate and run definitions with it.
pub struct AlgorithmFacadeImpl {
    validate_service: ValidateServiceImpl,
    execute_service: ExecuteServiceImpl,
}

impl AlgorithmFacade for AlgorithmFacadeImpl {
    fn new(max_loop_runs: u32) -> Self {
        Self {
            validate_service: ValidateServiceImpl::new(max_loop_runs),
            execute_service: ExecuteServiceImpl::new(max_loop_runs),
        }
    }

    fn validate(&self, algorithm: AlgorithmDto) -> ValidationStatus {
        self.validate_service.validate(algorithm)
    }

    fn run(&self, algorithm: AlgorithmDto, params: &AlgorithmParamsDto, mock_host: bool) -> RunOutcome {
        self.execute_service.run(algorithm, params, mock_host)
    }
}
