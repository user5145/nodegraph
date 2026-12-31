use std::collections::HashMap;
use std::error::Error;
use std::fmt;

/// Names what a block reads: another block, a run input, a loop's value. Human-readable, for easier
/// debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct InputId(String);

impl InputId {
    pub fn new(id: impl Into<String>) -> Self {
        Self(id.into())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// Names a lambda passed in with the run params. Human-readable, for easier debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct LambdaId(String);

impl LambdaId {
    pub fn new(id: impl Into<String>) -> Self {
        Self(id.into())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// Names a table axis. Human-readable, for easier debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct AxisId(String);

impl AxisId {
    pub fn new(id: impl Into<String>) -> Self {
        Self(id.into())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// A value passed between blocks. Numbers only for now; other kinds are added as more variants.
#[derive(Debug, Clone, PartialEq)]
pub enum InputValue {
    NumberValue(f64),
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct AlgorithmName(String);

impl AlgorithmName {
    const RULE: NameRule = NameRule {
        subject: "an algorithm name",
        max_length: 64,
    };

    pub fn new(value: impl Into<String>) -> Result<Self, NameRuleError> {
        Self::RULE.check(value.into()).map(Self)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct AlgorithmVersion {
    val: String,
}

impl AlgorithmVersion {
    const RULE: NameRule = NameRule {
        subject: "a version",
        max_length: 32,
    };

    pub fn new(value: impl Into<String>) -> Result<Self, NameRuleError> {
        Self::RULE.check(value.into()).map(|val| Self { val })
    }

    pub fn as_str(&self) -> &str {
        &self.val
    }
}

/// What algorithm names and versions may be: 1 to `max_length` ASCII letters, digits, '.', '_' or
/// '-', starting with a letter or digit.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct NameRule {
    subject: &'static str,
    max_length: usize,
}

impl NameRule {
    fn check(self, value: String) -> Result<String, NameRuleError> {
        if self.allows(&value) {
            Ok(value)
        } else {
            Err(NameRuleError { rule: self })
        }
    }

    fn allows(self, value: &str) -> bool {
        let mut characters = value.chars();
        let starts_with_letter_or_digit = characters
            .next()
            .is_some_and(|first| first.is_ascii_alphanumeric());
        // len() counts bytes, not characters: fine, as any non-ASCII value is refused anyway.
        value.len() <= self.max_length
            && starts_with_letter_or_digit
            && characters
                .all(|rest| rest.is_ascii_alphanumeric() || matches!(rest, '.' | '_' | '-'))
    }
}

/// An algorithm name or version that breaks its naming rule.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NameRuleError {
    rule: NameRule,
}

impl fmt::Display for NameRuleError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            formatter,
            "{} must be 1-{} letters, digits, '.', '_' or '-', starting with a letter or digit",
            self.rule.subject, self.rule.max_length
        )
    }
}

impl Error for NameRuleError {}

/// Out of range rules out only the candidate it happens in; an error stops the whole run.
#[derive(Debug, Clone, PartialEq)]
pub enum NodeResult {
    Success(InputValue),
    OutOfRange { reason: String },
    Error { reason: String },
}

/// Where a run is, for lambdas and dynamic inputs: the current value of every [`LoopVariable`] of
/// the repeat loops around the block being evaluated, by `<loop>.<name>`. Empty at the top level.
#[derive(Debug, Clone, PartialEq)]
pub struct StepStatus {
    pub values: HashMap<InputId, InputValue>,
}

pub trait DynamicInput {
    fn value_at(&self, status: &StepStatus) -> NodeResult;
}

impl<F: Fn(&StepStatus) -> NodeResult> DynamicInput for F {
    fn value_at(&self, status: &StepStatus) -> NodeResult {
        self(status)
    }
}

/// `inputs` holds exactly the inputs its block declares, so `inputs[&id]` on anything else panics.
pub trait BlockLambda {
    fn apply(&self, status: &StepStatus, inputs: &HashMap<InputId, InputValue>) -> NodeResult;
}

impl<F: Fn(&StepStatus, &HashMap<InputId, InputValue>) -> NodeResult> BlockLambda for F {
    fn apply(&self, status: &StepStatus, inputs: &HashMap<InputId, InputValue>) -> NodeResult {
        self(status, inputs)
    }
}

/// What one run needs besides the saved definition: which version to run, and the inputs and
/// lambdas it reads. A definition never stores these.
pub struct AlgorithmParamsVO {
    pub name: AlgorithmName,
    pub version: AlgorithmVersion,
    pub static_inputs: HashMap<InputId, InputValue>,
    pub dynamic_inputs: HashMap<InputId, Box<dyn DynamicInput>>,
    pub lambdas: HashMap<LambdaId, Box<dyn BlockLambda>>,
}

/// A definition as submitted or stored: configuration only, it can't run without
/// [`AlgorithmParamsVO`]. Its name and version are plain text because they are checked when it is
/// saved.
#[derive(Debug, Clone, PartialEq)]
pub struct AlgorithmVO {
    pub name: String,
    pub version: String,
    pub nodes: Vec<AlgorithmNode>,
}

/// Other blocks read this block's value by `name`; a loop's values are read as `<loop>.<output>`.
/// `input` is positional and used by thresholds, sums, products, divisions and lambdas only: tables
/// read through their axes, loops through their own fields. `min_width` and `min_height` are the
/// least size the editor draws the block at, 0 for none: it grows past them to fit what it holds.
#[derive(Debug, Clone, PartialEq)]
pub struct AlgorithmNode {
    pub name: InputId,
    /// `type` in the JSON definition; `type` is a Rust keyword.
    pub kind: NodeKind,
    pub input: Vec<InputId>,
    pub ui_pos_x: f64,
    pub ui_pos_y: f64,
    pub min_width: f64,
    pub min_height: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub enum NodeKind {
    Axes {
        axes: Vec<Axis>,
        output_axis: AxisId,
        points: Vec<Point>,
        interpolation: Interpolation,
        out_of_range: OutOfRangePolicy,
    },

    /// Input #0 is compared with `value` using >; #1 is used when above, #2 otherwise.
    Threshold { value: f64, unit_label: String },

    /// A value fixed in the definition, read by the block's name like any block's value. It reads
    /// nothing.
    Constant { value: f64, unit_label: String },

    /// The total of every input, each counted as often as it is listed. `unit_label` names the
    /// total's unit.
    Sum { unit_label: String },

    /// The product of every input, each counted as often as it is listed. `unit_label` names the
    /// product's unit.
    Multiply { unit_label: String },

    /// Input #0 divided by every input after it, left to right. A divisor of 0 is out of range: it
    /// rules out only the candidate it happens in. `unit_label` names the quotient's unit.
    Divide { unit_label: String },

    /// `lambda_id` is always the block's name: save refuses any other.
    Lambda { lambda_id: LambdaId },

    /// Runs `nodes` once per candidate and keeps the candidate with the best `score`. Every
    /// candidate sees the variables of the loops around it as they were when the search began.
    /// Inside, `candidate` is the candidate's number (1…n). Outside, only the winner's `outputs`
    /// are readable, plus `<loop>.winner` and, for a range, `<loop>.<range id>`.
    SearchLoop {
        compare_by: CompareBy,
        score: InputId,
        inputs: Vec<LoopInput>,
        candidates: Candidates,
        nodes: Vec<AlgorithmNode>,
        outputs: Vec<LoopOutput>,
    },

    /// Runs `nodes` once for every value of `range`, or until a run after which any of
    /// `break_when` holds: that run is the last. Its `variables` carry values from one run to the
    /// next: blocks inside, nested loops included, read them as `<loop>.<name>`. They are written
    /// only between runs, so every block in a run sees the same values. Outside, only `outputs`
    /// from the last run are readable.
    RepeatLoop {
        range: LoopRange,
        inputs: Vec<LoopInput>,
        variables: Vec<LoopVariable>,
        break_when: Vec<BreakRule>,
        nodes: Vec<AlgorithmNode>,
        outputs: Vec<LoopOutput>,
    },
}

/// `input_id` is none on the output axis; a missing clamp bound means no limit on that side.
#[derive(Debug, Clone, PartialEq)]
pub struct Axis {
    pub name_id: AxisId,
    pub input_id: Option<InputId>,
    pub clamp_max_value: Option<f64>,
    pub clamp_min_value: Option<f64>,
    pub unit_label: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Point {
    pub coord: Vec<PointValue>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct PointValue {
    pub value: f64,
    pub axis_id: AxisId,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Interpolation {
    Step,
    Linear,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum OutOfRangePolicy {
    Error,
    Clamp,
    Off,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum CompareBy {
    HigherWins,
    LowerWins,
}

/// How a [`BreakRule`] compares what it reads (on the left) with its value (on the right).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum BreakCondition {
    MoreThan,
    LessThan,
    AtLeast,
    AtMost,
    Equals,
    NotEquals,
}

/// Read once from the canvas around the loop. Not connected (`source` is none): reading it is an
/// error.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LoopInput {
    pub id: InputId,
    pub unit_label: String,
    pub source: Option<InputId>,
}

/// start, start + interval, … up to end: 9 to 11 every 1.5 runs 9 and 10.5. Readable inside as
/// `id`. `start`, `end` and `interval` are read around the loop, like its inputs, each time it
/// starts.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LoopRange {
    pub id: InputId,
    pub unit_label: String,
    pub start: InputId,
    pub end: InputId,
    pub interval: InputId,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Candidates {
    /// Each candidate connects its own slots, one input per slot; none means not connected.
    Listed {
        slots: Vec<Slot>,
        candidates: Vec<Candidate>,
    },

    /// One candidate per value of the range; the loop's inputs are shared by all of them.
    Ranged(LoopRange),
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Slot {
    pub id: InputId,
    pub unit_label: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Candidate {
    pub inputs: Vec<Option<InputId>>,
}

/// A value a repeat loop carries from run to run, read inside as `<loop>.<name>`. The first run
/// sees `start`, read from the canvas around the loop; after each run it takes the value of
/// `update`, a block inside the loop.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LoopVariable {
    pub name: InputId,
    pub start: InputId,
    pub update: InputId,
}

/// Stops a repeat loop after a run: `input_id`, a block (or a loop output) inside the loop or one
/// of the loop's variables as that run updated it, compared by `condition` with `value`.
#[derive(Debug, Clone, PartialEq)]
pub struct BreakRule {
    pub condition: BreakCondition,
    pub input_id: InputId,
    pub value: f64,
}

/// What the canvas around a loop reads as `<loop>.<name>`: the value of `from`, a block (or a
/// loop's output) inside, after the last run, or in the winning candidate.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LoopOutput {
    pub name: InputId,
    pub from: InputId,
}

/// `versions` in the order they were saved: the last one is the latest.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AlgorithmSummary {
    pub name: AlgorithmName,
    pub versions: Vec<AlgorithmVersion>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SaveOutcome {
    Saved,

    /// Saved versions never change.
    VersionExists,

    Invalid {
        problems: Vec<String>,
    },
}

#[derive(Debug, Clone, PartialEq)]
pub enum LoadOutcome {
    Found(AlgorithmVO),
    Missing,
}

/// A bug, such as a lambda reading an input it didn't declare, isn't an outcome: it panics.
#[derive(Debug, Clone, PartialEq)]
pub enum RunOutcome {
    Completed {
        values: HashMap<InputId, InputValue>,
        steps: Vec<Step>,
    },

    RuledOut {
        reason: String,
        steps: Vec<Step>,
    },

    Stopped {
        reason: String,
        steps: Vec<Step>,
    },

    /// Unknown name or version, or an input or lambda the definition needs wasn't passed.
    Rejected {
        problems: Vec<String>,
    },
}

impl RunOutcome {
    /// The steps the run took; none when it was rejected.
    pub fn steps(&self) -> &[Step] {
        match self {
            Self::Completed { steps, .. }
            | Self::RuledOut { steps, .. }
            | Self::Stopped { steps, .. } => steps,
            Self::Rejected { .. } => &[],
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub enum Step {
    Value {
        id: InputId,
        result: NodeResult,
    },

    Search {
        id: InputId,
        result: NodeResult,
        candidates: Vec<CandidateRun>,
    },

    Repeat {
        id: InputId,
        result: NodeResult,
        runs: Vec<IterationRun>,
    },
}

impl Step {
    pub fn id(&self) -> &InputId {
        match self {
            Self::Value { id, .. } | Self::Search { id, .. } | Self::Repeat { id, .. } => id,
        }
    }

    pub fn result(&self) -> &NodeResult {
        match self {
            Self::Value { result, .. }
            | Self::Search { result, .. }
            | Self::Repeat { result, .. } => result,
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct CandidateRun {
    pub number: u32,
    pub won: bool,
    pub result: NodeResult,
    pub steps: Vec<Step>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct IterationRun {
    pub loop_value: f64,
    pub steps: Vec<Step>,
}
