use std::collections::{HashMap, HashSet};

use crate::{AlgorithmDto, AlgorithmNodeDto, HostDynamicInput, InputId};
use crate::vo::ValidationStatus;
use super::domain_trait::AlgorithmAggRoot;
use super::node::AlgorithmNode;
use super::variables_version::VariablesVersion;

/// Turns a definition into an aggregate. A definition never becomes one when its pipes loop, when
/// its Wasm doesn't compile, or when a node's pipes, or a loop's outputs, carry different copies of
/// the variables.
pub struct AlgorithmAggRootFactory {}

impl AlgorithmAggRootFactory {
    pub(crate) fn new() -> Self {
        Self {}
    }

    /// Builds each canvas's nodes in `build_order`, so a node's `variables_version` is known before
    /// the nodes it feeds. Every host block keeps its own handle to its lambda from
    /// `host_dynamic_inputs`; `mock_host` runs their mock Wasm instead, so the browser can run
    /// definitions that use them.
    pub fn create(
        &self,
        algorithm: AlgorithmDto,
        host_dynamic_inputs: &HashMap<InputId, HostDynamicInput>,
        mock_host: bool,
    ) -> Result<Box<dyn AlgorithmAggRoot>, ValidationStatus> {
        todo!()
    }

    /// One canvas's node names (the top level, or a loop's inside), each after the nodes upstream
    /// of it. Refuses pipes that loop.
    fn build_order(&self, nodes: &[AlgorithmNodeDto]) -> Result<Vec<InputId>, ValidationStatus> {
        let by_name: HashMap<&InputId, &AlgorithmNodeDto> =
            nodes.iter().map(|node| (&node.name, node)).collect();
        let mut in_progress = HashSet::new();
        let mut done = HashSet::new();
        let mut order = Vec::new();
        for node in nodes {
            self.visit(node, &by_name, &mut in_progress, &mut done, &mut order)?;
        }
        Ok(order)
    }

    /// Puts `node` in `order` after everything upstream of it. `in_progress` holds the nodes whose
    /// upstream is still being walked: meeting one of them again means the pipes lead back to it.
    /// `done` holds the nodes already in `order`, so a node read by several others is walked once.
    fn visit(
        &self,
        node: &AlgorithmNodeDto,
        by_name: &HashMap<&InputId, &AlgorithmNodeDto>,
        in_progress: &mut HashSet<InputId>,
        done: &mut HashSet<InputId>,
        order: &mut Vec<InputId>,
    ) -> Result<(), ValidationStatus> {
        if done.contains(&node.name) {
            return Ok(());
        }
        if !in_progress.insert(node.name.clone()) {
            return Err(ValidationStatus::Incorrect {
                reason: format!("{} is in a loop: its pipes lead back to it", node.name.as_str()),
            });
        }
        for upstream in self.upstream_of(node) {
            // An id naming no node of this canvas is a variable, a run input or, inside a loop, a
            // value of the canvas around it: nothing to walk.
            if let Some(upstream_node) = by_name.get(&upstream) {
                self.visit(upstream_node, by_name, in_progress, done, order)?;
            }
        }
        in_progress.remove(&node.name);
        done.insert(node.name.clone());
        order.push(node.name.clone());
        Ok(())
    }

    /// The node names `node` reads through pipes: its `input`, a table's axes' `input_id`, a
    /// variable change's `variables` values, and for a loop every id outside it that its inner
    /// nodes, candidates and stop rules read. `<loop>.<output>` counts as the loop.
    fn upstream_of(&self, node: &AlgorithmNodeDto) -> Vec<InputId> {
        todo!()
    }

    /// The copy `node` reads: the one copy its `upstream` nodes' pipes carry, skipping `Any`. When
    /// none carries one, `canvas_start` if it reads a variable (`Initial`, or inside a loop that
    /// loop's `LoopRunStart`), else `Any`. Pipes carrying different copies are refused.
    fn variables_version(
        &self,
        node: &AlgorithmNodeDto,
        upstream: &[&AlgorithmNode],
        canvas_start: &VariablesVersion,
    ) -> Result<VariablesVersion, ValidationStatus> {
        todo!()
    }
}
