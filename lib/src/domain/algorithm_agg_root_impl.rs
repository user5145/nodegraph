use std::collections::HashMap;

use crate::{AlgorithmParamsDto, InputId};
use crate::vo::{NodeResult, RunOutcome, Step, ValidationStatus};
use super::domain_trait::AlgorithmAggRoot;
use super::node::AlgorithmNode;
use super::variables::Variables;
use super::variables_version::VariablesVersion;

/// One algorithm and the state of its run, saved after every node that runs so the editor can
/// step through it and show every value.
pub(crate) struct AlgorithmAggRootImpl {
    /// The top-level canvas; loops hold their own nodes.
    nodes: Vec<AlgorithmNode>,

    /// Every copy made so far in this run; `Initial` holds the variables the host passed to `run`.
    /// A node finds its copy under its `variables_version`; `Any` never has one, as its nodes read
    /// no variable.
    variables: HashMap<VariablesVersion, Variables>,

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
