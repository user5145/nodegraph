use std::collections::HashMap;
use derive_more::{Deref, Display};
use crate::{AlgorithmDto, BreakRuleDto, InputValueDto};

/// Names a table axis. Human-readable, for easier debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Deref, Display)]
#[derive(serde::Deserialize)]
pub struct AxisId(String);

#[cfg(feature = "uniffi")]
uniffi::custom_newtype!(AxisId, String);

impl AxisId {
    pub fn new(id: impl Into<String>) -> Self {
        Self(id.into())
    }
}

/// Names what a block reads: another block, a run input, a loop's value. Human-readable, for easier
/// debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Deref, Display)]
#[derive(serde::Deserialize)]
pub struct InputId( String );

#[cfg(feature = "uniffi")]
uniffi::custom_newtype!(InputId, String);

impl InputId {
    const MAX_NAME_LENGTH: usize = 64;

    pub fn new(id: impl Into<String>) -> Self {
        Self(id.into())
    }

    /// `<loop>.<name>`: a loop's output outside it, or a repeat loop's variable inside it.
    pub(crate) fn dotted(loop_name: &InputId, name: &InputId) -> Self {
        Self(format!("{loop_name}.{name}"))
    }

    /// The node this id reads: the loop for `<loop>.<name>`, otherwise the id itself.
    pub(crate) fn node_name(&self) -> InputId {
        match self.0.split_once('.') {
            Some((node, _)) => Self(node.to_string()),
            None => self.clone(),
        }
    }

    /// Letters, digits and _, starting with a letter: names end up quoted in messages and logs.
    pub(crate) fn is_valid_name(&self) -> bool {
        let mut characters = self.0.chars();
        let starts_with_letter = characters.next().is_some_and(|first| first.is_ascii_alphabetic());
        starts_with_letter
            && self.0.len() <= Self::MAX_NAME_LENGTH
            && characters.all(|character| character.is_ascii_alphanumeric() || character == '_')
    }

    /// A valid name, or `<loop>.<name>` made of two.
    pub(crate) fn is_valid_variable_name(&self) -> bool {
        match self.0.split_once('.') {
            Some((loop_name, name)) => Self::new(loop_name).is_valid_name() && Self::new(name).is_valid_name(),
            None => self.is_valid_name(),
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PointValue {
    pub value: f64,
    pub axis_id: AxisId,
}

#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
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
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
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

#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
pub enum ValidationStatus {
    OK {
    },

    Incorrect {
        reason: String,
    },
}

#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
pub struct CandidateRun {
    pub number: u32,
    pub won: bool,
    pub result: NodeResult,
    pub steps: Vec<Step>,
}

/// One run of a repeat loop: its number (1…n), the variables as the run left them, and its steps.
#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
pub struct IterationRun {
    pub number: u32,
    pub variables: HashMap<InputId, InputValueDto>,
    pub steps: Vec<Step>,
}

/// Out of range rules out only the candidate it happens in; an error stops the whole run.
#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
pub enum NodeResult {
    Success(InputValueDto),
    OutOfRange { reason: String },
    Error { reason: String },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
#[derive(serde::Deserialize)]
pub enum Interpolation {
    Step,
    Linear,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
#[derive(serde::Deserialize)]
pub enum OutOfRangePolicy {
    Error,
    Clamp,
    Off,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
#[derive(serde::Deserialize)]
pub enum CompareBy {
    HigherWins,
    LowerWins,
}

impl CompareBy {
    pub(crate) fn beats(&self, score: f64, best: f64) -> bool {
        match self {
            Self::HigherWins => score > best,
            Self::LowerWins => score < best,
        }
    }
}

/// How a [`BreakRuleDto`] compares what it reads (on the left) with what it's compared to (on the
/// right).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
#[derive(serde::Deserialize)]
pub enum BreakCondition {
    MoreThan,
    LessThan,
    AtLeast,
    AtMost,
    Equals,
    NotEquals,
}

impl BreakCondition {
    pub(crate) fn holds(&self, left: f64, right: f64) -> bool {
        match self {
            Self::MoreThan => left > right,
            Self::LessThan => left < right,
            Self::AtLeast => left >= right,
            Self::AtMost => left <= right,
            Self::Equals => left == right,
            Self::NotEquals => left != right,
        }
    }
}