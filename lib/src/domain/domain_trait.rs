use crate::{AlgorithmDto, AlgorithmParamsDto, InputId};
use crate::vo::{RunOutcome, ValidationStatus};

pub trait ExecuteService {
    fn run(&self, algorithm: AlgorithmDto, params: &AlgorithmParamsDto, mock_host: bool) -> RunOutcome;
}

pub trait ValidateService {
    fn validate(&self, algorithm: AlgorithmDto) -> ValidationStatus;
}

/// The run methods take `&mut self`: they save every result and step in the aggregate as they go.
pub trait AlgorithmAggRoot {
    /// Starts a run with `params`, runs it step by step to the end and says how it ended.
    fn run(&mut self, params: &AlgorithmParamsDto) -> RunOutcome;
    fn validate(&self) -> ValidationStatus;
    /// The nodes the next step runs: every needed node whose inputs are worked out.
    fn get_next_runnable_nodes(&self) -> Vec<InputId>;
    fn run_next_runnable_nodes(&mut self);
    fn has_completed(&self) -> bool;
}
