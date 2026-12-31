use crate::{InputId};
use crate::vo::{RunOutcome, ValidationStatus};

pub trait ExecuteService {
    fn run(&self, );
}

pub trait ValidateService {
    fn validate(&self, );
}

pub trait AlgorithmAggRoot {
    fn run(&self, ) -> RunOutcome;
    fn validate(&self, ) -> ValidationStatus;
    fn get_next_runnable_nodes(&self, ) -> Vec<InputId>;
    fn detect_loop(&self, ) -> ValidationStatus;
    fn run_next_runnable_nodes(&self, ) -> RunOutcome;
    fn has_completed(&self, ) -> RunOutcome;
}