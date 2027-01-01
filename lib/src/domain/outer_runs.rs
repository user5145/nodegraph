use crate::{InputId, InputValueDto};
use crate::vo::NodeResult;
use super::canvas_run::CanvasRun;
use super::halt::Halt;
use super::variables_version::VariablesVersion;

/// The runs of the canvases around a loop's inside, nearest first. Blocks inside read the values of
/// blocks outside through it; the loop reads its own fields (range, slots) as its node sees them.
pub(crate) struct OuterRuns<'a> {
    run: &'a CanvasRun,
    /// The copy of the variables the loop's node reads in `run`.
    variables_version: &'a VariablesVersion,
    outer: Option<&'a OuterRuns<'a>>,
}

impl<'a> OuterRuns<'a> {
    pub(crate) fn new(
        run: &'a CanvasRun,
        variables_version: &'a VariablesVersion,
        outer: Option<&'a OuterRuns<'a>>,
    ) -> Self {
        Self { run, variables_version, outer }
    }

    /// A value worked out, or provided by a loop, in one of the canvases around.
    pub(crate) fn value_of(&self, id: &InputId) -> Option<&'a NodeResult> {
        self.run.value_here(id).or_else(|| self.outer.and_then(|outer| outer.value_of(id)))
    }

    /// `id` as the loop's own node reads it in the canvas around.
    pub(crate) fn read(&self, id: &InputId) -> Result<InputValueDto, Halt> {
        self.run.read(id, self.variables_version, self.outer)
    }
}
