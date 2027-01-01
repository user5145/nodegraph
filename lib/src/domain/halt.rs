use crate::InputId;
use crate::vo::NodeResult;

/// Why a canvas run stopped early: the id whose value failed, and how. A search loop rules out the
/// candidate on an out of range halt; anything else ends the whole run.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Halt {
    pub(crate) at: InputId,
    pub(crate) result: NodeResult,
}

impl Halt {
    pub(crate) fn new(at: InputId, result: NodeResult) -> Self {
        Self { at, result }
    }

    pub(crate) fn is_out_of_range(&self) -> bool {
        matches!(self.result, NodeResult::OutOfRange { .. })
    }

    /// `<at>: <why>`, as the trace and the editor show it.
    pub(crate) fn reason(&self) -> String {
        match &self.result {
            NodeResult::OutOfRange { reason } | NodeResult::Error { reason } => {
                format!("{}: {}", self.at.as_str(), reason)
            }
            NodeResult::Success(_) => format!("{}: succeeded", self.at.as_str()),
        }
    }
}
