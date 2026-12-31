use std::collections::HashMap;
use crate::domain::domain_trait::AlgorithmAggRoot;
use crate::InputId;

pub struct AlgorithmAggRootFactory {}

impl AlgorithmAggRootFactory {
    pub(crate) fn new() -> AlgorithmAggRootFactory {
        todo!()
    }

    pub fn create(&self) -> Box<dyn AlgorithmAggRoot> {
        return AlgorithmAggRootImpl {
            wasmRuntimePerLambda: HashMap::new()
        }
    }
}
