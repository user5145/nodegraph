use std::collections::HashMap;
use crate::{AlgorithmParamsVO, AlgorithmVO, InputId, InputValue, NodeResult};

/// What hosts call to save, load, list and run algorithm definitions.
pub trait AlgorithmFacade {
    fn validate(&self, algorithm: AlgorithmVO) -> ValidationStatus;

    /// Returns all the steps, not only the final result, to make debugging easier.
    fn run(&self, algorithm: AlgorithmVO, params: &AlgorithmParamsVO, mock_host: bool) -> RunOutcome;
}

#[derive(Debug, Clone, PartialEq)]
pub enum ValidationStatus {
    OK {
    },

    Incorrect {
        reason: String,
    },
}

#[derive(Debug, Clone, PartialEq)]
pub enum RunOutcome {
    Completed {
        values: HashMap<InputId, InputValue>,
        steps: Vec<Step>,
    },

    RuledOut {
        reason: String,
        steps: Vec<Step>,
    },

    Stopped {
        reason: String,
        steps: Vec<Step>,
    },

    /// Unknown name or version, or an input or lambda the definition needs wasn't passed.
    Rejected {
        problems: Vec<String>,
    },
}

#[derive(Debug, Clone, PartialEq)]
pub enum Step {
    Value {
        id: InputId,
        result: NodeResult,
    },

    Search {
        id: InputId,
        result: NodeResult,
        candidates: Vec<CandidateRun>,
    },

    Repeat {
        id: InputId,
        result: NodeResult,
        runs: Vec<IterationRun>,
    },
}

#[derive(Debug, Clone, PartialEq)]
pub struct CandidateRun {
    pub number: u32,
    pub won: bool,
    pub result: NodeResult,
    pub steps: Vec<Step>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct IterationRun {
    pub loop_value: f64,
    pub steps: Vec<Step>,
}