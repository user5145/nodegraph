use crate::InputId;
use crate::domain::canvas::Canvas;
use crate::domain::variables_version::VariablesVersion;
use super::node_kind::NodeKind;
use super::search_loop::SearchLoop;

/// A node as the engine runs it. The editor's layout (position, minimum size) and unit labels stay
/// in the DTO: running and validating never read them.
pub(crate) struct AlgorithmNode {
    pub(crate) name: InputId,
    /// Every id it reads through pipes, in order: for a table its input axes' ids, for a loop the
    /// ids outside it that it reads inside.
    pub(crate) input: Vec<InputId>,
    pub(crate) kind: NodeKind,
    /// The copy of the variables it reads, worked out by the factory from the pipes. A loop's is
    /// the copy it received: its inner nodes start from the loop's `LoopRunStart`.
    pub(crate) variables_version: VariablesVersion,
}

impl AlgorithmNode {
    /// The copy its value's pipe carries on: the one it reads, except that a ChangeVariable passes
    /// on the copy it made.
    pub(crate) fn output_variables_version(&self) -> VariablesVersion {
        match self.kind {
            NodeKind::ChangeVariable(_) => VariablesVersion::ChangedBy(self.name.clone()),
            _ => self.variables_version.clone(),
        }
    }

    /// `input`, plus the ids a variable change copies into the variables.
    pub(crate) fn reads(&self) -> Vec<&InputId> {
        let changes = match &self.kind {
            NodeKind::ChangeVariable(change) => change.variables.values().collect(),
            _ => Vec::new(),
        };
        self.input.iter().chain(changes).collect()
    }

    /// Everything wrong with this node, each message starting with `label` and its name.
    pub(crate) fn problems(&self, canvas: &Canvas, label: &str) -> Vec<String> {
        let label = format!("{label}{}", self.name.as_str());
        let kind_problems = match &self.kind {
            NodeKind::Block(block) => block.problems(&self.input),
            NodeKind::Threshold(threshold) => threshold.problems(&self.input),
            NodeKind::ChangeVariable(change) => change.problems(&self.input),
            NodeKind::SearchLoop(_) | NodeKind::RepeatLoop(_) => Vec::new(),
        };
        let own = self
            .name_problems()
            .into_iter()
            .chain(self.read_problems(canvas))
            .chain(kind_problems)
            .map(|problem| format!("{label}: {problem}"));
        let inside = match &self.kind {
            NodeKind::SearchLoop(search) => search.problems(&label),
            NodeKind::RepeatLoop(repeat) => repeat.problems(&label),
            _ => Vec::new(),
        };
        own.chain(inside).collect()
    }

    fn name_problems(&self) -> Vec<String> {
        let name = self.name.as_str();
        let mut problems = Vec::new();
        if !self.name.is_valid_name() {
            problems.push(format!("\"{name}\" isn't a valid name (letters, digits and _, starting with a letter, at most 64)"));
        }
        if name == SearchLoop::CANDIDATE || name == SearchLoop::WINNER {
            problems.push(format!("\"{name}\" is a reserved name"));
        }
        problems
    }

    /// A loop is read through its outputs, as `<loop>.<output>`; nothing else has outputs.
    fn read_problems(&self, canvas: &Canvas) -> Vec<String> {
        self.reads()
            .into_iter()
            .filter_map(|id| {
                let read = canvas.node_read_by(id)?;
                let output = id.as_str().split_once('.').map(|(_, output)| output);
                let exposed = |output: &str| match &read.kind {
                    NodeKind::SearchLoop(search) => search.exposes(output),
                    NodeKind::RepeatLoop(repeat) => repeat.exposes(output),
                    _ => false,
                };
                let is_loop = matches!(read.kind, NodeKind::SearchLoop(_) | NodeKind::RepeatLoop(_));
                let name = read.name.as_str();
                match output {
                    None if is_loop => Some(format!("{name} is a loop; read one of its outputs as {name}.<output>")),
                    Some(output) if !exposed(output) => Some(format!("{name} has no output {output}")),
                    _ => None,
                }
            })
            .collect()
    }
}
