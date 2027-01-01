use std::collections::HashMap;

use crate::{AlgorithmDto, AlgorithmNodeDto, HostDynamicInput, InputId};
use crate::vo::ValidationStatus;
use super::domain_trait::AlgorithmAggRoot;
use super::node::AlgorithmNode;
use super::variables_version::VariablesVersion;

/// Turns a definition into an aggregate. A definition never becomes one when its Wasm doesn't
/// compile, or when a node's pipes, or a loop's outputs, carry different copies of the variables.
pub struct AlgorithmAggRootFactory {}

impl AlgorithmAggRootFactory {
    pub(crate) fn new() -> Self {
        Self {}
    }

    /// Builds nodes upstream first, so each one's `variables_version` is known before the nodes
    /// it feeds. Every host block keeps its own handle to its lambda from `host_dynamic_inputs`;
    /// `mock_host` runs their mock Wasm instead, so the browser can run definitions that use them.
    pub fn create(
        &self,
        algorithm: AlgorithmDto,
        host_dynamic_inputs: &HashMap<InputId, HostDynamicInput>,
        mock_host: bool,
    ) -> Result<Box<dyn AlgorithmAggRoot>, ValidationStatus> {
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
