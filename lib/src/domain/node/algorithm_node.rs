use crate::InputId;
use crate::domain::variables_version::VariablesVersion;
use super::node_kind::NodeKind;

/// A node as the engine runs it. The editor's layout (position, minimum size) and unit labels stay
/// in the DTO: running and validating never read them.
pub(crate) struct AlgorithmNode {
    pub(crate) name: InputId,
    pub(crate) input: Vec<InputId>,
    pub(crate) kind: NodeKind,
    /// The copy of the variables it reads, worked out by the factory from the pipes. A loop's is
    /// the copy it received: its inner nodes start from the loop's `LoopRunStart`.
    pub(crate) variables_version: VariablesVersion,
}

impl AlgorithmNode {
    /// The copy its value's pipe carries on: the one it reads, except that a ChangeVariable passes
    /// on the copy it made.
    pub(crate) fn output_variables_version(&self) -> VariablesVersion {
        match self.kind {
            NodeKind::ChangeVariable(_) => VariablesVersion::ChangedBy(self.name.clone()),
            _ => self.variables_version.clone(),
        }
    }
}
