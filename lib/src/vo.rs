use std::collections::HashMap;
use derive_more::Deref;
use crate::InputValue;

/// Names a table axis. Human-readable, for easier debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Deref)]
pub struct AxisId(String);

/// Names what a block reads: another block, a run input, a loop's value. Human-readable, for easier
/// debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Deref)]
pub struct InputId( String );

#[derive(Debug, Clone, PartialEq)]
pub struct PointValue {
    pub value: f64,
    pub axis_id: AxisId,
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
pub enum ValidationStatus {
    OK {
    },

    Incorrect {
        reason: String,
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

/// Out of range rules out only the candidate it happens in; an error stops the whole run.
#[derive(Debug, Clone, PartialEq)]
pub enum NodeResult {
    Success(InputValue),
    OutOfRange { reason: String },
    Error { reason: String },
}