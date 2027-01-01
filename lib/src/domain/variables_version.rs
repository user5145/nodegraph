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
