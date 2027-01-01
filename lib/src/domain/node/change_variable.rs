use std::collections::HashMap;

use crate::InputId;

/// Gives every node downstream of it its own copy of the variables: the copy its pipes brought,
/// with `variables` changed. Nodes upstream of it and on other pipes keep the copy they had. Its
/// value is its `input`, passed through unchanged.
pub(crate) struct ChangeVariable {
    /// Variable name → the id whose value it gets. A name the copy doesn't have yet is added.
    pub(crate) variables: HashMap<InputId, InputId>,
}
