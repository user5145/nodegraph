use crate::InputId;
use super::node_kind::NodeKind;

/// A node as the engine runs it. The editor's layout (position, minimum size) and unit labels stay
/// in the DTO: running and validating never read them.
pub(crate) struct AlgorithmNode {
    pub(crate) name: InputId,
    pub(crate) input: Vec<InputId>,
    pub(crate) kind: NodeKind,
}
