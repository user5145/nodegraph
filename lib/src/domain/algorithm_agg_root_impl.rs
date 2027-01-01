use std::collections::HashMap;

use crate::{AlgorithmParamsDto, InputId};
use crate::vo::{RunOutcome, ValidationStatus};
use super::canvas::Canvas;
use super::canvas_run::CanvasRun;
use super::domain_trait::AlgorithmAggRoot;
use super::problems::Problems;
use super::variables::Variables;
use super::variables_version::VariablesVersion;

/// One algorithm and the state of its run, saved after every step so the editor can step through
/// it and show every value.
pub(crate) struct AlgorithmAggRootImpl {
    /// The top-level canvas; loops hold their own.
    canvas: Canvas,
    max_loop_runs: u32,
    /// The current run of the top-level canvas: every result, step and copy of the variables so
    /// far. Before the first run, one with nothing to run.
    current_run: CanvasRun,
}

impl AlgorithmAggRootImpl {
    pub(crate) fn new(canvas: Canvas, max_loop_runs: u32) -> Self {
        let current_run =
            CanvasRun::new(&canvas, &[], VariablesVersion::Initial, Variables::default(), HashMap::new(), max_loop_runs);
        Self { canvas, max_loop_runs, current_run }
    }
}

impl AlgorithmAggRoot for AlgorithmAggRootImpl {
    fn run(&mut self, params: &AlgorithmParamsDto) -> RunOutcome {
        self.current_run = CanvasRun::new(
            &self.canvas,
            &self.canvas.final_nodes(),
            VariablesVersion::Initial,
            Variables::new(params.variables.clone()),
            HashMap::new(),
            self.max_loop_runs,
        );
        while !self.has_completed() {
            self.run_next_runnable_nodes();
        }
        self.current_run.outcome()
    }

    fn validate(&self) -> ValidationStatus {
        Problems::new(self.canvas.problems("")).to_validation_status()
    }

    fn get_next_runnable_nodes(&self) -> Vec<InputId> {
        self.current_run.runnable_nodes()
    }

    fn run_next_runnable_nodes(&mut self) {
        self.current_run.run_runnable_nodes(&self.canvas, None);
    }

    fn has_completed(&self) -> bool {
        self.current_run.finished()
    }
}
