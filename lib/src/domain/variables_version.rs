use crate::InputId;

/// Which copy of the variables a node reads. Worked out from the pipes, never stored in the
/// definition: the editor doesn't know about it.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub(crate) enum VariablesVersion {
    /// Reads no variable, directly or through its pipes, so its value can't differ between copies
    /// (a Constant, or blocks reading only constants): it fits a pipe carrying any copy.
    Any,
    /// The variables the host passed to the run.
    Initial,
    /// The copy made by the ChangeVariable node with this name.
    ChangedBy(InputId),
    /// The copy each run of the loop with this name starts from: the copy the loop received plus
    /// a repeat loop's own variables, as the previous run left them. Changes made inside never
    /// leave the loop: only its outputs do.
    LoopRunStart(InputId),
}

impl VariablesVersion {
    /// As a problem names it.
    pub(crate) fn description(&self) -> String {
        match self {
            Self::Any => "any copy".to_string(),
            Self::Initial => "the run's variables".to_string(),
            Self::ChangedBy(change) => format!("the copy {} made", change.as_str()),
            Self::LoopRunStart(loop_name) => format!("the copy a run of {} starts from", loop_name.as_str()),
        }
    }
}
