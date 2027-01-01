use std::collections::{HashMap, HashSet};

use crate::{CandidatesDto, InputId, InputValueDto, OutputDto};
use crate::vo::{CandidateRun, CompareBy, NodeResult, Step};
use crate::domain::candidate_range::CandidateRange;
use crate::domain::canvas::Canvas;
use crate::domain::canvas_run::CanvasRun;
use crate::domain::halt::Halt;
use crate::domain::loop_outcome::LoopOutcome;
use crate::domain::outer_runs::OuterRuns;
use crate::domain::variables::Variables;
use crate::domain::variables_version::VariablesVersion;

/// Runs its canvas once per candidate, each seeing the variables it received as they were when the
/// search began, and keeps the candidate with the best score; ties keep the earlier one. Out of
/// range rules out only that candidate; an error ends the whole run. Inside, `candidate` is the
/// candidate's range value, or for listed candidates its number (1…n). Outside, only the winner's
/// `outputs` are readable, plus `<loop>.winner`: the winner's `candidate`.
pub(crate) struct SearchLoop {
    pub(crate) compare_by: CompareBy,
    pub(crate) best_output: InputId,
    pub(crate) candidates: CandidatesDto,
    pub(crate) canvas: Canvas,
    pub(crate) outputs: Vec<OutputDto>,
}

impl SearchLoop {
    pub(crate) const CANDIDATE: &'static str = "candidate";
    pub(crate) const WINNER: &'static str = "winner";

    pub(crate) fn run(&self, name: &InputId, received: Variables, around: &OuterRuns<'_>, max_loop_runs: u32) -> LoopOutcome {
        let candidates = match self.loop_values_per_candidate(around, max_loop_runs) {
            Ok(candidates) => candidates,
            Err(result) => return self.outcome(name, result, HashMap::new(), Vec::new()),
        };
        let start_version = VariablesVersion::LoopRunStart(name.clone());
        let roots: Vec<InputId> =
            [self.best_output.clone()].into_iter().chain(self.outputs.iter().map(|output| output.from.clone())).collect();
        let mut runs: Vec<CandidateRun> = Vec::new();
        let mut best: Option<(usize, f64, HashMap<InputId, InputValueDto>)> = None;
        for (index, loop_values) in candidates.into_iter().enumerate() {
            let number = index as u32 + 1;
            let mut run = CanvasRun::new(&self.canvas, &roots, start_version.clone(), received.clone(), loop_values, max_loop_runs);
            let scored = run.run_to_end(&self.canvas, Some(around)).and_then(|()| self.scored(&run, &start_version, around));
            let result = match scored {
                Ok((score, exports)) => {
                    if best.as_ref().is_none_or(|(_, best_score, _)| self.compare_by.beats(score, *best_score)) {
                        best = Some((index, score, exports));
                    }
                    NodeResult::Success(InputValueDto::NumberValue(score))
                }
                Err(halt) if halt.is_out_of_range() => NodeResult::OutOfRange { reason: halt.reason() },
                Err(halt) => {
                    runs.push(CandidateRun { number: i64::from(number), won: false, result: halt.result.clone(), steps: run.into_steps() });
                    let result = NodeResult::Error { reason: format!("candidate {number} › {}", halt.reason()) };
                    return self.outcome(name, result, HashMap::new(), runs);
                }
            };
            runs.push(CandidateRun { number: i64::from(number), won: false, result, steps: run.into_steps() });
        }
        let Some((winner, score, exports)) = best else {
            let result = NodeResult::OutOfRange { reason: "no candidate is possible".to_string() };
            return self.outcome(name, result, HashMap::new(), runs);
        };
        if let Some(run) = runs.get_mut(winner) {
            run.won = true;
        }
        self.outcome(name, NodeResult::Success(InputValueDto::NumberValue(score)), exports, runs)
    }

    pub(crate) fn exposes(&self, output: &str) -> bool {
        output == Self::WINNER || self.outputs.iter().any(|own| own.name.as_str() == output)
    }

    /// Everything wrong with this loop and the canvas inside it, each message starting with `label`.
    pub(crate) fn problems(&self, label: &str) -> Vec<String> {
        let mut problems = Vec::new();
        if let CandidatesDto::Listed { candidates } = &self.candidates {
            if candidates.is_empty() {
                problems.push("needs at least one candidate".to_string());
            }
            let slots: HashSet<&InputId> = candidates.iter().flat_map(|candidate| candidate.inputs.keys()).collect();
            for slot in slots {
                if !slot.is_valid_name() || slot.as_str() == Self::CANDIDATE {
                    problems.push(format!("slot \"{slot}\" isn't a valid name (letters, digits and _, starting with a letter)"));
                }
                if self.canvas.node_read_by(slot).is_some() {
                    problems.push(format!("{slot} is both a slot and a block inside"));
                }
            }
        }
        problems.extend(self.output_problems());
        problems
            .into_iter()
            .map(|problem| format!("{label}: {problem}"))
            .chain(self.canvas.problems(&format!("{label} › ")))
            .collect()
    }

    /// What each candidate provides inside: `candidate`, plus a listed candidate's slots, read
    /// around the loop. A slot out of range rules out only its candidate, when the candidate reads it.
    fn loop_values_per_candidate(
        &self,
        around: &OuterRuns<'_>,
        max_loop_runs: u32,
    ) -> Result<Vec<HashMap<InputId, NodeResult>>, NodeResult> {
        let candidate = InputId::new(Self::CANDIDATE);
        let number = |value: f64| NodeResult::Success(InputValueDto::NumberValue(value));
        match &self.candidates {
            CandidatesDto::Ranged { start, end, interval } => {
                let read = |id: &InputId| around.read(id).map(|value| value.number()).map_err(|halt| self.failed_around(&halt));
                let range = CandidateRange::new(read(start)?, read(end)?, read(interval)?);
                Ok(range.values(max_loop_runs)?.into_iter().map(|value| HashMap::from([(candidate.clone(), number(value))])).collect())
            }
            CandidatesDto::Listed { candidates } => {
                if candidates.len() > max_loop_runs as usize {
                    return Err(NodeResult::Error {
                        reason: format!("it lists {} candidates; the limit is {max_loop_runs}", candidates.len()),
                    });
                }
                candidates
                    .iter()
                    .enumerate()
                    .map(|(index, listed)| {
                        let mut values = HashMap::from([(candidate.clone(), number(index as f64 + 1.0))]);
                        for (slot, source) in &listed.inputs {
                            let value = match around.read(source) {
                                Ok(value) => NodeResult::Success(value),
                                Err(halt) if halt.is_out_of_range() => NodeResult::OutOfRange { reason: halt.reason() },
                                Err(halt) => return Err(self.failed_around(&halt)),
                            };
                            values.insert(slot.clone(), value);
                        }
                        Ok(values)
                    })
                    .collect()
            }
        }
    }

    fn failed_around(&self, halt: &Halt) -> NodeResult {
        match halt.result {
            NodeResult::OutOfRange { .. } => NodeResult::OutOfRange { reason: halt.reason() },
            _ => NodeResult::Error { reason: halt.reason() },
        }
    }

    /// The score and outputs of a candidate whose run finished, plus `winner`.
    fn scored(
        &self,
        run: &CanvasRun,
        start_version: &VariablesVersion,
        around: &OuterRuns<'_>,
    ) -> Result<(f64, HashMap<InputId, InputValueDto>), Halt> {
        let score = run.read(&self.best_output, start_version, Some(around))?.number();
        let mut exports = HashMap::new();
        for output in &self.outputs {
            exports.insert(output.name.clone(), run.read(&output.from, start_version, Some(around))?);
        }
        let candidate = run.read(&InputId::new(Self::CANDIDATE), start_version, Some(around))?;
        exports.insert(InputId::new(Self::WINNER), candidate);
        Ok((score, exports))
    }

    fn output_problems(&self) -> Vec<String> {
        let mut seen = HashSet::new();
        self.outputs
            .iter()
            .flat_map(|output| {
                let name = output.name.as_str();
                let mut problems = Vec::new();
                if !output.name.is_valid_name() {
                    problems.push(format!("output \"{name}\" isn't a valid name (letters, digits and _, starting with a letter)"));
                }
                if name == Self::WINNER {
                    problems.push(format!("output \"{name}\" is a reserved name"));
                }
                if !seen.insert(name) {
                    problems.push(format!("two outputs are named {name}"));
                }
                problems
            })
            .collect()
    }

    fn outcome(
        &self,
        name: &InputId,
        result: NodeResult,
        exports: HashMap<InputId, InputValueDto>,
        candidates: Vec<CandidateRun>,
    ) -> LoopOutcome {
        LoopOutcome { result: result.clone(), exports, step: Step::Search { id: name.clone(), result, candidates } }
    }
}
