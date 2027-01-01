use std::collections::HashMap;

use crate::{AlgorithmParamsDto, HostDynamicInput, InputId, InputValueDto};
use crate::vo::{NodeResult, RunOutcome, Step, ValidationStatus};
use super::domain_trait::AlgorithmAggRoot;
use super::node::AlgorithmNode;

/// One algorithm and the state of its run, saved after every node that runs so the editor can
/// step through it and show every value.
pub(crate) struct AlgorithmAggRootImpl {
    /// The top-level canvas; loops hold their own nodes.
    nodes: Vec<AlgorithmNode>,

    /// The current run's inputs, as the host passed them to `run`.
    variables: HashMap<InputId, InputValueDto>,
    host_dynamic_inputs: HashMap<InputId, HostDynamicInput>,

    /// Every id worked out so far in this run: blocks, run inputs and `<loop>.<output>` values.
    results: HashMap<InputId, NodeResult>,
    /// The trace in the order values finished; a loop's step holds its candidates' or runs' steps.
    steps: Vec<Step>,
}

impl AlgorithmAggRootImpl {
    pub(crate) fn new(nodes: Vec<AlgorithmNode>) -> Self {
        Self {
            nodes,
            variables: HashMap::new(),
            host_dynamic_inputs: HashMap::new(),
            results: HashMap::new(),
            steps: Vec::new(),
        }
    }
}

impl AlgorithmAggRoot for AlgorithmAggRootImpl {
    fn run(&mut self, params: &AlgorithmParamsDto) -> RunOutcome {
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

    fn run_next_runnable_nodes(&mut self) -> RunOutcome {
        todo!()
    }

    fn has_completed(&self) -> RunOutcome {
        todo!()
    }
}
