use crate::AlgorithmDto;
use crate::vo::ValidationStatus;
use super::domain_trait::AlgorithmAggRoot;

/// Turns a definition into an aggregate. A definition whose Wasm doesn't compile never becomes one.
pub struct AlgorithmAggRootFactory {}

impl AlgorithmAggRootFactory {
    pub(crate) fn new() -> Self {
        Self {}
    }

    /// `mock_host` swaps every host lambda for its mock Wasm, so the browser can run definitions
    /// that use them.
    pub fn create(&self, algorithm: AlgorithmDto, mock_host: bool) -> Result<Box<dyn AlgorithmAggRoot>, ValidationStatus> {
        todo!()
    }
}
