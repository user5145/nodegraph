use std::collections::HashMap;
use crate::InputId;
use crate::vo::{RunOutcome, ValidationStatus};
use super::domain_trait::AlgorithmAggRoot;

struct AlgorithmAggRootImpl {
    wasmRuntimePerLambda: HashMap<InputId, WasmService>
}

impl AlgorithmAggRoot for AlgorithmAggRootImpl {
    fn run(&self) -> RunOutcome {
        todo!()
    }

    fn validate(&self) -> ValidationStatus {
        todo!()
    }

    fn get_next_runnable_nodes(&self) -> Vec<InputId> {
        todo!()
    }

    fn detect_loop(&self) -> ValidationStatus {
        todo!()
    }

    fn run_next_runnable_nodes(&self) -> RunOutcome {
        todo!()
    }

    fn has_completed(&self) -> RunOutcome {
        todo!()
    }
}