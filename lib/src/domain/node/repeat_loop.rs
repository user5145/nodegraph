use std::collections::{HashMap, HashSet};

use crate::{BreakRuleDto, InputId, InputValueDto, OutputDto, VariableDto};
use crate::vo::{IterationRun, NodeResult, Step};
use crate::domain::canvas::Canvas;
use crate::domain::canvas_run::CanvasRun;
use crate::domain::halt::Halt;
use crate::domain::loop_outcome::LoopOutcome;
use crate::domain::outer_runs::OuterRuns;
use crate::domain::variables::Variables;
use crate::domain::variables_version::VariablesVersion;

/// Runs its canvas until a run after which any of `break_when` holds: that run is the last. Out of
/// range in any run makes the whole loop out of range; an error ends the whole run, and so does
/// reaching the loop limit first.
pub(crate) struct RepeatLoop {
    /// The loop's own variables as the first run sees them, on top of the copy the loop received.
    pub(crate) variables: HashMap<InputId, InputValueDto>,
    pub(crate) break_when: Vec<BreakRuleDto>,
    pub(crate) canvas: Canvas,
    pub(crate) outputs: Vec<OutputDto>,
    /// The copy that reaches its outputs and stop rules: the stop rules read it, and the next run
    /// starts from it.
    pub(crate) end_version: VariablesVersion,
}

impl RepeatLoop {
    pub(crate) fn run(&self, name: &InputId, received: Variables, around: &OuterRuns<'_>, max_loop_runs: u32) -> LoopOutcome {
        let start_version = VariablesVersion::LoopRunStart(name.clone());
        let mut start = received.changed(self.own_variables(name));
        let mut runs = Vec::new();
        for number in 1..=max_loop_runs {
            let mut run = CanvasRun::new(&self.canvas, &self.roots(), start_version.clone(), start.clone(), HashMap::new(), max_loop_runs);
            let ended = run
                .run_to_end(&self.canvas, Some(around))
                .and_then(|()| self.stops(&run, around))
                .and_then(|stops| if stops { self.exports(&run, around).map(Some) } else { Ok(None) });
            let end = run.variables_of(&self.end_version);
            runs.push(IterationRun { number: i64::from(number), variables: (*end).clone(), steps: run.into_steps() });
            match ended {
                Ok(Some(exports)) => {
                    let result = NodeResult::Success(InputValueDto::NumberValue(f64::from(number)));
                    return self.outcome(name, result, exports, runs);
                }
                Ok(None) => start = end,
                Err(halt) => return self.outcome(name, self.halted(&halt, number), HashMap::new(), runs),
            }
        }
        let result = NodeResult::Error { reason: format!("it ran {max_loop_runs} times and no stop rule held") };
        self.outcome(name, result, HashMap::new(), runs)
    }

    pub(crate) fn exposes(&self, output: &str) -> bool {
        self.outputs.iter().any(|own| own.name.as_str() == output)
    }

    /// Everything wrong with this loop and the canvas inside it, each message starting with `label`.
    pub(crate) fn problems(&self, label: &str) -> Vec<String> {
        let mut problems = Vec::new();
        if self.break_when.is_empty() {
            problems.push("a repeat loop needs at least one stop rule".to_string());
        }
        problems.extend(
            self.variables
                .keys()
                .filter(|variable| !variable.is_valid_name())
                .map(|variable| format!("variable \"{variable}\" isn't a valid name (letters, digits and _, starting with a letter)")),
        );
        let mut seen = HashSet::new();
        for output in &self.outputs {
            let name = output.name.as_str();
            if !output.name.is_valid_name() {
                problems.push(format!("output \"{name}\" isn't a valid name (letters, digits and _, starting with a letter)"));
            }
            if !seen.insert(name) {
                problems.push(format!("two outputs are named {name}"));
            }
        }
        problems
            .into_iter()
            .map(|problem| format!("{label}: {problem}"))
            .chain(self.canvas.problems(&format!("{label} › ")))
            .collect()
    }

    /// Read inside as `<loop>.<name>`.
    fn own_variables(&self, name: &InputId) -> Vec<VariableDto> {
        self.variables
            .iter()
            .map(|(variable, value)| VariableDto { id: InputId::dotted(name, variable), value: value.clone() })
            .collect()
    }

    fn roots(&self) -> Vec<InputId> {
        self.outputs
            .iter()
            .map(|output| output.from.clone())
            .chain(self.break_when.iter().flat_map(|rule| [rule.input_id.clone(), rule.compared_to.clone()]))
            .collect()
    }

    fn stops(&self, run: &CanvasRun, around: &OuterRuns<'_>) -> Result<bool, Halt> {
        for rule in &self.break_when {
            let left = run.read(&rule.input_id, &self.end_version, Some(around))?.number();
            let right = run.read(&rule.compared_to, &self.end_version, Some(around))?.number();
            if rule.condition.holds(left, right) {
                return Ok(true);
            }
        }
        Ok(false)
    }

    fn exports(&self, run: &CanvasRun, around: &OuterRuns<'_>) -> Result<HashMap<InputId, InputValueDto>, Halt> {
        self.outputs
            .iter()
            .map(|output| run.read(&output.from, &self.end_version, Some(around)).map(|value| (output.name.clone(), value)))
            .collect()
    }

    fn halted(&self, halt: &Halt, number: u32) -> NodeResult {
        let reason = format!("run {number} › {}", halt.reason());
        if halt.is_out_of_range() { NodeResult::OutOfRange { reason } } else { NodeResult::Error { reason } }
    }

    fn outcome(
        &self,
        name: &InputId,
        result: NodeResult,
        exports: HashMap<InputId, InputValueDto>,
        runs: Vec<IterationRun>,
    ) -> LoopOutcome {
        LoopOutcome { result: result.clone(), exports, step: Step::Repeat { id: name.clone(), result, runs } }
    }
}
