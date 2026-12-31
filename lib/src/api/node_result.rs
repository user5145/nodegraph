use crate::InputValue;

/// Out of range rules out only the candidate it happens in; an error stops the whole run.
#[derive(Debug, Clone, PartialEq)]
pub enum NodeResult {
    Success(InputValue),
    OutOfRange { reason: String },
    Error { reason: String },
}