use std::collections::{HashMap, HashSet};

use crate::{AlgorithmNodeDto, InputId};

/// While the factory builds a loop's inside: the canvases around it, nearest first, and what the
/// loop provides inside. An id they provide doesn't change while the loop runs, so to the copies of
/// the variables it's like a Constant; any other id a block reads that names no block is a variable.
pub(crate) struct OuterCanvases<'a> {
    /// The nodes of the canvas holding the loop.
    nodes: &'a HashMap<&'a InputId, &'a AlgorithmNodeDto>,
    /// The loop itself: while it runs, `<loop>.<name>` reads its variables, not its outputs.
    entered_loop: &'a InputId,
    /// `candidate` and the candidates' slots; nothing for a repeat loop.
    provided: HashSet<InputId>,
    outer: Option<&'a OuterCanvases<'a>>,
}

impl<'a> OuterCanvases<'a> {
    pub(crate) fn new(
        nodes: &'a HashMap<&'a InputId, &'a AlgorithmNodeDto>,
        entered_loop: &'a InputId,
        provided: HashSet<InputId>,
        outer: Option<&'a OuterCanvases<'a>>,
    ) -> Self {
        Self { nodes, entered_loop, provided, outer }
    }

    pub(crate) fn provides(&self, id: &InputId) -> bool {
        let node = id.node_name();
        self.provided.contains(id)
            || (node != *self.entered_loop && self.nodes.contains_key(&node))
            || self.outer.is_some_and(|outer| outer.provides(id))
    }
}
