use crate::{AlgorithmParamsDto, AlgorithmDto};
use crate::vo::{RunOutcome, ValidationStatus};

/// What hosts call to save, load, list and run algorithm definitions.
pub trait AlgorithmFacade {
    fn new (loop_overflow_value: int) -> Self;

    fn validate(&self, algorithm: AlgorithmDto) -> ValidationStatus;

    /// Returns all the steps, not only the final result, to make debugging easier.
    fn run(&self, algorithm: AlgorithmDto, params: &AlgorithmParamsDto, mock_host: bool) -> RunOutcome;
}