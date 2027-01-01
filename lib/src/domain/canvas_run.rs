use std::collections::{HashMap, HashSet};

use crate::{InputId, InputValueDto, VariableDto};
use crate::vo::{NodeResult, RunOutcome, Step};
use super::canvas::Canvas;
use super::halt::Halt;
use super::loop_outcome::LoopOutcome;
use super::node::{AlgorithmNode, BlockInput, ChangeVariable, NodeKind, ThresholdBlock};
use super::outer_runs::OuterRuns;
use super::variables::Variables;
use super::variables_version::VariablesVersion;

/// One evaluation of one canvas: the top level, one search candidate or one run of a repeat loop.
/// Only the nodes its roots need run, each once, in steps: a node runs in the step after the nodes
/// it needs, so a threshold's unused branch never runs. It stops at the first value that fails.
pub(crate) struct CanvasRun {
    max_loop_runs: u32,
    /// What the loop around provides inside: `candidate` and the candidate's slots.
    loop_values: HashMap<InputId, NodeResult>,
    /// Every copy of the variables made so far, under the version that names it.
    variables: HashMap<VariablesVersion, Variables>,
    /// Node results, plus `<loop>.<output>` for the loops that ran.
    results: HashMap<InputId, NodeResult>,
    /// The values the run hands out: blocks that ran and loops' outputs.
    values: HashMap<InputId, InputValueDto>,
    /// The trace, in the order values finished.
    steps: Vec<Step>,
    needed: HashSet<InputId>,
    /// Needed nodes that can't run yet, with how many of the nodes they need haven't finished.
    waiting: HashMap<InputId, usize>,
    /// For each unfinished node, the needed nodes waiting for it.
    readers: HashMap<InputId, Vec<InputId>>,
    /// Each threshold whose branch is chosen, with the input it passes on.
    chosen_branches: HashMap<InputId, InputId>,
    runnable: Vec<InputId>,
    halt: Option<Halt>,
}

impl CanvasRun {
    /// `roots` are the ids the run must work out; those naming no node here are read when asked.
    pub(crate) fn new(
        canvas: &Canvas,
        roots: &[InputId],
        start_version: VariablesVersion,
        start: Variables,
        loop_values: HashMap<InputId, NodeResult>,
        max_loop_runs: u32,
    ) -> Self {
        let mut run = Self {
            max_loop_runs,
            loop_values,
            variables: HashMap::from([(start_version, start)]),
            results: HashMap::new(),
            values: HashMap::new(),
            steps: Vec::new(),
            needed: HashSet::new(),
            waiting: HashMap::new(),
            readers: HashMap::new(),
            chosen_branches: HashMap::new(),
            runnable: Vec::new(),
            halt: None,
        };
        for root in roots {
            if let Some(node) = canvas.node_read_by(root) {
                run.need(canvas, node);
            }
        }
        run
    }

    pub(crate) fn runnable_nodes(&self) -> Vec<InputId> {
        self.runnable.clone()
    }

    pub(crate) fn finished(&self) -> bool {
        self.halt.is_some() || self.runnable.is_empty()
    }

    /// Runs every runnable node; the nodes this frees run in the next step.
    pub(crate) fn run_runnable_nodes(&mut self, canvas: &Canvas, outer: Option<&OuterRuns<'_>>) {
        for name in std::mem::take(&mut self.runnable) {
            if self.halt.is_some() {
                return;
            }
            let Some(node) = canvas.node_read_by(&name) else { continue };
            match &node.kind {
                NodeKind::Block(block) => match self.inputs_of(node, outer) {
                    Ok(inputs) => {
                        let no_variables = Variables::default();
                        let variables = self.variables.get(&node.variables_version).unwrap_or(&no_variables);
                        let result = block.run(&inputs, variables);
                        self.finish(&node.name, result);
                    }
                    Err(halt) => self.finish(&halt.at, halt.result),
                },
                NodeKind::Threshold(threshold) => match self.chosen_branches.get(&node.name).cloned() {
                    None => self.choose_branch(canvas, node, threshold, outer),
                    Some(chosen) => {
                        let passed_on = self.read(&chosen, &node.variables_version, outer);
                        self.finish_with(&node.name, passed_on);
                    }
                },
                NodeKind::ChangeVariable(change) => self.change_variables(node, change, outer),
                NodeKind::SearchLoop(search) => {
                    let received = self.variables_of(&node.variables_version);
                    let around = OuterRuns::new(self, &node.variables_version, outer);
                    let outcome = search.run(&node.name, received, &around, self.max_loop_runs);
                    self.finish_loop(&node.name, outcome);
                }
                NodeKind::RepeatLoop(repeat) => {
                    let received = self.variables_of(&node.variables_version);
                    let around = OuterRuns::new(self, &node.variables_version, outer);
                    let outcome = repeat.run(&node.name, received, &around, self.max_loop_runs);
                    self.finish_loop(&node.name, outcome);
                }
            }
        }
    }

    pub(crate) fn run_to_end(&mut self, canvas: &Canvas, outer: Option<&OuterRuns<'_>>) -> Result<(), Halt> {
        while !self.finished() {
            self.run_runnable_nodes(canvas, outer);
        }
        match &self.halt {
            Some(halt) => Err(halt.clone()),
            None => Ok(()),
        }
    }

    /// `id` as a node reading the `variables_version` copy sees it: a node here, a value the loop
    /// provides, a value of a canvas around, and only then a variable.
    pub(crate) fn read(
        &self,
        id: &InputId,
        variables_version: &VariablesVersion,
        outer: Option<&OuterRuns<'_>>,
    ) -> Result<InputValueDto, Halt> {
        let variable = || {
            self.variables
                .get(variables_version)
                .and_then(|variables| variables.get(id))
                .map(|value| NodeResult::Success(value.clone()))
        };
        let result = self
            .value_here(id)
            .or_else(|| outer.and_then(|outer| outer.value_of(id)))
            .cloned()
            .or_else(variable)
            .unwrap_or_else(|| NodeResult::Error {
                reason: "there's no block, loop value or variable with this name".to_string(),
            });
        match result {
            NodeResult::Success(value) => Ok(value),
            failed => Err(Halt::new(id.clone(), failed)),
        }
    }

    /// A value worked out, or provided by the loop around, in this run.
    pub(crate) fn value_here(&self, id: &InputId) -> Option<&NodeResult> {
        self.results.get(id).or_else(|| self.loop_values.get(id))
    }

    /// The copy a node reading `variables_version` sees; a node reading none gets an empty one.
    pub(crate) fn variables_of(&self, variables_version: &VariablesVersion) -> Variables {
        self.variables.get(variables_version).cloned().unwrap_or_default()
    }

    pub(crate) fn into_steps(self) -> Vec<Step> {
        self.steps
    }

    /// How a run of the top level ended, for the host.
    pub(crate) fn outcome(&self) -> RunOutcome {
        let steps = self.steps.clone();
        match &self.halt {
            Some(halt) if halt.is_out_of_range() => RunOutcome::RuledOut { reason: halt.reason(), steps },
            Some(halt) => RunOutcome::Stopped { reason: halt.reason(), steps },
            None => RunOutcome::Completed { values: self.values.clone(), steps },
        }
    }

    fn need(&mut self, canvas: &Canvas, node: &AlgorithmNode) {
        if !self.needed.insert(node.name.clone()) {
            return;
        }
        let dependencies = self.dependencies_of(canvas, node);
        self.wait_for(canvas, &node.name, dependencies);
    }

    /// The nodes here that `node` needs before it can run: all it reads, except that a threshold
    /// first needs only what it compares; plus the ChangeVariable that made the copy it reads.
    fn dependencies_of<'c>(&self, canvas: &'c Canvas, node: &AlgorithmNode) -> Vec<&'c AlgorithmNode> {
        let reads = match &node.kind {
            NodeKind::Threshold(_) => node.input.first().into_iter().collect(),
            _ => node.reads(),
        };
        let maker = match &node.variables_version {
            VariablesVersion::ChangedBy(maker) => Some(maker),
            _ => None,
        };
        let mut seen = HashSet::new();
        reads
            .into_iter()
            .chain(maker)
            .filter_map(|id| canvas.node_read_by(id))
            .filter(|dependency| seen.insert(&dependency.name))
            .collect()
    }

    fn wait_for(&mut self, canvas: &Canvas, name: &InputId, dependencies: Vec<&AlgorithmNode>) {
        let mut unfinished = 0;
        for dependency in dependencies {
            if self.results.contains_key(&dependency.name) {
                continue;
            }
            self.need(canvas, dependency);
            self.readers.entry(dependency.name.clone()).or_default().push(name.clone());
            unfinished += 1;
        }
        if unfinished == 0 {
            self.runnable.push(name.clone());
        } else {
            self.waiting.insert(name.clone(), unfinished);
        }
    }

    fn inputs_of(&self, node: &AlgorithmNode, outer: Option<&OuterRuns<'_>>) -> Result<Vec<BlockInput>, Halt> {
        node.input
            .iter()
            .map(|id| self.read(id, &node.variables_version, outer).map(|value| BlockInput { id: id.clone(), value }))
            .collect()
    }

    /// Reads what the threshold compares, then needs only the input it passes on.
    fn choose_branch(
        &mut self,
        canvas: &Canvas,
        node: &AlgorithmNode,
        threshold: &ThresholdBlock,
        outer: Option<&OuterRuns<'_>>,
    ) {
        let compared = match node.input.first() {
            Some(id) => self.read(id, &node.variables_version, outer),
            None => Err(Halt::new(node.name.clone(), threshold.missing_inputs(&node.input))),
        };
        let chosen = compared.and_then(|value| {
            threshold
                .chosen_input(&node.input, value.number())
                .ok_or_else(|| Halt::new(node.name.clone(), threshold.missing_inputs(&node.input)))
        });
        match chosen {
            Ok(chosen) => {
                self.chosen_branches.insert(node.name.clone(), chosen.clone());
                let branch = canvas.node_read_by(chosen).into_iter().collect();
                self.wait_for(canvas, &node.name, branch);
            }
            Err(halt) => self.finish(&halt.at, halt.result),
        }
    }

    /// Makes this node's copy of the variables, then passes its input on unchanged.
    fn change_variables(&mut self, node: &AlgorithmNode, change: &ChangeVariable, outer: Option<&OuterRuns<'_>>) {
        let changes: Result<Vec<VariableDto>, Halt> = change
            .variables
            .iter()
            .map(|(variable, source)| {
                self.read(source, &node.variables_version, outer)
                    .map(|value| VariableDto { id: variable.clone(), value })
            })
            .collect();
        let changes = match changes {
            Ok(changes) => changes,
            Err(halt) => return self.finish(&halt.at, halt.result),
        };
        let copy = self.variables_of(&node.variables_version).changed(changes);
        self.variables.insert(VariablesVersion::ChangedBy(node.name.clone()), copy);
        let passed_on = match node.input.first() {
            Some(id) => self.read(id, &node.variables_version, outer),
            None => Err(Halt::new(node.name.clone(), change.missing_input())),
        };
        self.finish_with(&node.name, passed_on);
    }

    /// A value read on behalf of `name` is its result; a failed read halts at what was read.
    fn finish_with(&mut self, name: &InputId, read: Result<InputValueDto, Halt>) {
        match read {
            Ok(value) => self.finish(name, NodeResult::Success(value)),
            Err(halt) => self.finish(&halt.at, halt.result),
        }
    }

    fn finish(&mut self, name: &InputId, result: NodeResult) {
        if let NodeResult::Success(value) = &result {
            self.values.insert(name.clone(), value.clone());
        }
        self.steps.push(Step::Value { id: name.clone(), result: result.clone() });
        self.settle(name, result);
    }

    fn finish_loop(&mut self, name: &InputId, outcome: LoopOutcome) {
        for (output, value) in outcome.exports {
            let id = InputId::dotted(name, &output);
            self.values.insert(id.clone(), value.clone());
            self.results.insert(id, NodeResult::Success(value));
        }
        self.steps.push(outcome.step);
        self.settle(name, outcome.result);
    }

    /// Keeps `result` and frees the nodes waiting for it, or halts the run when it failed.
    fn settle(&mut self, name: &InputId, result: NodeResult) {
        let failed = !matches!(result, NodeResult::Success(_));
        if failed {
            self.halt = Some(Halt::new(name.clone(), result.clone()));
        }
        self.results.insert(name.clone(), result);
        if failed {
            return;
        }
        for reader in self.readers.remove(name).unwrap_or_default() {
            let Some(unfinished) = self.waiting.get_mut(&reader) else { continue };
            *unfinished = unfinished.saturating_sub(1);
            if *unfinished == 0 {
                self.waiting.remove(&reader);
                self.runnable.push(reader);
            }
        }
    }
}
