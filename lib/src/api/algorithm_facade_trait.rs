use crate::{AlgorithmParamsDto, AlgorithmDto};
use crate::vo::{RunOutcome, ValidationStatus};

/// What hosts call to validate and run algorithm definitions. The library stores nothing: hosts
/// keep the definitions.
pub trait AlgorithmFacade {
    /// `max_loop_runs` caps both a repeat loop's runs and a search loop's candidates, for every run
    /// of this instance; past it the run stops. Nothing guarantees that a repeat loop's stop rules
    /// ever hold.
    fn new(max_loop_runs: u32) -> Self where Self: Sized;

    fn validate(&self, algorithm: AlgorithmDto) -> ValidationStatus;

    /// Returns all the steps, not only the final result, to make debugging easier.
    fn run(&self, algorithm: AlgorithmDto, params: &AlgorithmParamsDto, mock_host: bool) -> RunOutcome;
}