use std::collections::HashMap;

use derive_more::Deref;
use nodegraph as lib;
use serde::{Deserialize, Serialize};
use tsify::Tsify;

use crate::input_value_dto::InputValueDto;

/// Names a table axis. Human-readable, for easier debugging.
#[derive(Tsify, Deserialize, Debug, Clone, Deref)]
pub struct AxisId(String);

impl From<AxisId> for lib::AxisId {
    fn from(id: AxisId) -> Self {
        Self::new(id.0)
    }
}

/// Names what a block reads: another block, a run input, a loop's value. Human-readable, for easier
/// debugging.
#[derive(Tsify, Serialize, Deserialize, Debug, Clone, PartialEq, Eq, Hash, Deref)]
pub struct InputId(String);

impl From<InputId> for lib::InputId {
    fn from(id: InputId) -> Self {
        Self::new(id.0)
    }
}

impl From<lib::InputId> for InputId {
    fn from(id: lib::InputId) -> Self {
        Self(id.to_string())
    }
}

#[derive(Tsify, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct PointValue {
    value: f64,
    axis_id: AxisId,
}

impl From<PointValue> for lib::PointValue {
    fn from(point: PointValue) -> Self {
        Self {
            value: point.value,
            axis_id: point.axis_id.into(),
        }
    }
}

#[derive(Tsify, Serialize, Debug, Clone)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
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

impl From<lib::Step> for Step {
    fn from(step: lib::Step) -> Self {
        match step {
            lib::Step::Value { id, result } => Self::Value {
                id: id.into(),
                result: result.into(),
            },
            lib::Step::Search { id, result, candidates } => Self::Search {
                id: id.into(),
                result: result.into(),
                candidates: candidates.into_iter().map(Into::into).collect(),
            },
            lib::Step::Repeat { id, result, runs } => Self::Repeat {
                id: id.into(),
                result: result.into(),
                runs: runs.into_iter().map(Into::into).collect(),
            },
        }
    }
}

// `hashmap_as_object` here makes every map in the outcome a plain object, not a `Map`: tsify
// serializes the whole value with the settings of the type returned (tsify 0.5.8 source,
// `Tsify::into_js`).
#[derive(Tsify, Serialize, Debug, Clone)]
#[tsify(hashmap_as_object)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
pub enum RunOutcome {
    Completed {
        values: HashMap<InputId, InputValueDto>,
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

impl From<lib::RunOutcome> for RunOutcome {
    fn from(outcome: lib::RunOutcome) -> Self {
        match outcome {
            lib::RunOutcome::Completed { values, steps } => Self::Completed {
                values: values.into_iter().map(|(id, value)| (id.into(), value.into())).collect(),
                steps: steps.into_iter().map(Into::into).collect(),
            },
            lib::RunOutcome::RuledOut { reason, steps } => Self::RuledOut {
                reason,
                steps: steps.into_iter().map(Into::into).collect(),
            },
            lib::RunOutcome::Stopped { reason, steps } => Self::Stopped {
                reason,
                steps: steps.into_iter().map(Into::into).collect(),
            },
            lib::RunOutcome::Rejected { problems } => Self::Rejected { problems },
        }
    }
}

#[derive(Tsify, Serialize, Debug, Clone)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
pub enum ValidationStatus {
    OK {},

    Incorrect { reason: String },
}

impl From<lib::ValidationStatus> for ValidationStatus {
    fn from(status: lib::ValidationStatus) -> Self {
        match status {
            lib::ValidationStatus::OK {} => Self::OK {},
            lib::ValidationStatus::Incorrect { reason } => Self::Incorrect { reason },
        }
    }
}

#[derive(Tsify, Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CandidateRun {
    number: u32,
    won: bool,
    result: NodeResult,
    steps: Vec<Step>,
}

impl From<lib::CandidateRun> for CandidateRun {
    fn from(run: lib::CandidateRun) -> Self {
        Self {
            number: run.number,
            won: run.won,
            result: run.result.into(),
            steps: run.steps.into_iter().map(Into::into).collect(),
        }
    }
}

/// One run of a repeat loop: its number (1…n), the variables as the run left them, and its steps.
#[derive(Tsify, Serialize, Debug, Clone)]
#[tsify(hashmap_as_object)]
#[serde(rename_all = "camelCase")]
pub struct IterationRun {
    number: u32,
    variables: HashMap<InputId, InputValueDto>,
    steps: Vec<Step>,
}

impl From<lib::IterationRun> for IterationRun {
    fn from(run: lib::IterationRun) -> Self {
        Self {
            number: run.number,
            variables: run.variables.into_iter().map(|(id, value)| (id.into(), value.into())).collect(),
            steps: run.steps.into_iter().map(Into::into).collect(),
        }
    }
}

/// Out of range rules out only the candidate it happens in; an error stops the whole run.
#[derive(Tsify, Serialize, Debug, Clone)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
pub enum NodeResult {
    Success { value: InputValueDto },
    OutOfRange { reason: String },
    Error { reason: String },
}

impl From<lib::NodeResult> for NodeResult {
    fn from(result: lib::NodeResult) -> Self {
        match result {
            lib::NodeResult::Success(value) => Self::Success { value: value.into() },
            lib::NodeResult::OutOfRange { reason } => Self::OutOfRange { reason },
            lib::NodeResult::Error { reason } => Self::Error { reason },
        }
    }
}

#[derive(Tsify, Deserialize, Debug, Clone, Copy)]
pub enum Interpolation {
    Step,
    Linear,
}

impl From<Interpolation> for lib::Interpolation {
    fn from(interpolation: Interpolation) -> Self {
        match interpolation {
            Interpolation::Step => Self::Step,
            Interpolation::Linear => Self::Linear,
        }
    }
}

#[derive(Tsify, Deserialize, Debug, Clone, Copy)]
pub enum OutOfRangePolicy {
    Error,
    Clamp,
    Off,
}

impl From<OutOfRangePolicy> for lib::OutOfRangePolicy {
    fn from(policy: OutOfRangePolicy) -> Self {
        match policy {
            OutOfRangePolicy::Error => Self::Error,
            OutOfRangePolicy::Clamp => Self::Clamp,
            OutOfRangePolicy::Off => Self::Off,
        }
    }
}

#[derive(Tsify, Deserialize, Debug, Clone, Copy)]
pub enum CompareBy {
    HigherWins,
    LowerWins,
}

impl From<CompareBy> for lib::CompareBy {
    fn from(compare_by: CompareBy) -> Self {
        match compare_by {
            CompareBy::HigherWins => Self::HigherWins,
            CompareBy::LowerWins => Self::LowerWins,
        }
    }
}

/// How a `BreakRuleDto` compares what it reads (on the left) with what it's compared to (on the
/// right).
#[derive(Tsify, Deserialize, Debug, Clone, Copy)]
pub enum BreakCondition {
    MoreThan,
    LessThan,
    AtLeast,
    AtMost,
    Equals,
    NotEquals,
}

impl From<BreakCondition> for lib::BreakCondition {
    fn from(condition: BreakCondition) -> Self {
        match condition {
            BreakCondition::MoreThan => Self::MoreThan,
            BreakCondition::LessThan => Self::LessThan,
            BreakCondition::AtLeast => Self::AtLeast,
            BreakCondition::AtMost => Self::AtMost,
            BreakCondition::Equals => Self::Equals,
            BreakCondition::NotEquals => Self::NotEquals,
        }
    }
}
