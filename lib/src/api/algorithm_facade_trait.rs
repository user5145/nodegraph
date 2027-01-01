use crate::{AlgorithmParamsDto, AlgorithmDto, JsonDto, JsonError, JsonService};
use crate::vo::{RunOutcome, ValidationStatus};

/// What hosts call to validate and run algorithm definitions. The library stores nothing: hosts
/// keep the definitions.
pub trait AlgorithmFacade {
    /// `max_loop_runs` caps both a repeat loop's runs and a search loop's candidates, for every run
    /// of this instance; past it the run stops. Nothing guarantees that a repeat loop's stop rules
    /// ever hold.
    fn new(max_loop_runs: u32) -> Self where Self: Sized;

    fn validate(&self, algorithm: AlgorithmDto) -> ValidationStatus;

    /// [`Self::validate`] for the definition's JSON, as the editor exports it.
    fn validate_json(&self, algorithm: JsonDto) -> Result<ValidationStatus, JsonError> {
        let algorithm = JsonService.from_json(&algorithm)?;
        Ok(self.validate(algorithm))
    }

    /// Returns all the steps, not only the final result, to make debugging easier.
    fn run(&self, algorithm: AlgorithmDto, params: &AlgorithmParamsDto, mock_host: bool) -> RunOutcome;

    /// [`Self::run`] for the definition's JSON, as the editor exports it.
    fn run_json(&self, algorithm: JsonDto, params: &AlgorithmParamsDto, mock_host: bool) -> Result<RunOutcome, JsonError> {
        let algorithm = JsonService.from_json(&algorithm)?;
        Ok(self.run(algorithm, params, mock_host))
    }
}