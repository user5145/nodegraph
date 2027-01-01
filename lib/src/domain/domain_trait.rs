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
    fn run(&mut self, params: &AlgorithmParamsDto) -> RunOutcome;
    fn validate(&self) -> ValidationStatus;
    fn get_next_runnable_nodes(&self) -> Vec<InputId>;
    fn detect_loop(&self) -> ValidationStatus;
    fn run_next_runnable_nodes(&mut self) -> RunOutcome;
    fn has_completed(&self) -> RunOutcome;
}
