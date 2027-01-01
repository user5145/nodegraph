use std::collections::{HashMap, HashSet};

use crate::InputId;
use super::node::AlgorithmNode;

/// One canvas: the top level, or a loop's inside. Its node names are unique: the factory refuses
/// definitions where they aren't.
pub(crate) struct Canvas {
    nodes: Vec<AlgorithmNode>,
    index: HashMap<InputId, usize>,
}

impl Canvas {
    pub(crate) fn new(nodes: Vec<AlgorithmNode>) -> Self {
        let index = nodes.iter().enumerate().map(|(position, node)| (node.name.clone(), position)).collect();
        Self { nodes, index }
    }

    /// The node `id` reads here, if it reads one: `<loop>.<name>` reads the loop.
    pub(crate) fn node_read_by(&self, id: &InputId) -> Option<&AlgorithmNode> {
        self.index.get(&id.node_name()).and_then(|position| self.nodes.get(*position))
    }

    /// The nodes nothing else here reads: a run of the top level works these out, and what they need.
    pub(crate) fn final_nodes(&self) -> Vec<InputId> {
        let read: HashSet<InputId> =
            self.nodes.iter().flat_map(|node| node.reads()).map(|id| id.node_name()).collect();
        self.nodes.iter().filter(|node| !read.contains(&node.name)).map(|node| node.name.clone()).collect()
    }

    /// Everything wrong with this canvas's nodes, each message starting with `label`.
    pub(crate) fn problems(&self, label: &str) -> Vec<String> {
        self.nodes.iter().flat_map(|node| node.problems(self, label)).collect()
    }
}
