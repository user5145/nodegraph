use std::byte_str::ByteString;
use std::collections::HashMap;
use std::error::Error;
use std::fmt;
use derive_more::Deref;

/// Names what a block reads: another block, a run input, a loop's value. Human-readable, for easier
/// debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Deref)]
pub struct InputId( String );

/// A value passed between blocks. Numbers only for now; other kinds are added as more variants.
#[derive(Debug, Clone, PartialEq)]
pub enum InputValue {
    NumberValue(f64),
}

pub struct Variable {
    pub id: InputId,
    pub init_value: InputValue,
}

/// Names a table axis. Human-readable, for easier debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Deref)]
pub struct AxisId(String);

#[derive(Debug, Clone, PartialEq, Eq, Hash, Deref)]
pub struct AlgorithmName(String);

#[derive(Debug, Clone, PartialEq, Eq, Hash, Deref)]
pub struct AlgorithmVersion (String);

/// Out of range rules out only the candidate it happens in; an error stops the whole run.
#[derive(Debug, Clone, PartialEq)]
pub enum NodeResult {
    Success(InputValue),
    OutOfRange { reason: String },
    Error { reason: String },
}

/// What one run needs besides the saved definition: which version to run, and the inputs and
/// lambdas it reads. A definition never stores these.
pub struct AlgorithmParamsVO {
    pub variables: HashMap<InputId, InputValue>,
    pub host_dynamic_inputs: HashMap<InputId, Box<fn(inputs: HashMap<InputId, InputValue>) -> InputValue>>
}

/// A definition as submitted or stored: configuration only, it can't run without
/// [`AlgorithmParamsVO`].
#[derive(Debug, Clone, PartialEq)]
pub struct AlgorithmVO {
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

    WasmDynamicBlock {
        // only inputs listed as expected gets passed to calculate
        expected_inputs: Vec<InputId>,
        // contains both static and dynamic inputs,
        // all dynamic inputs get pre calculated, a loop is detected
        calculate_wasm_base64: String, //fn(inputs: HashMap<InputId, InputValue>) -> InputValue>,
        wasm_hash: String
    },

    HostDynamicBlock {
        // only inputs listed as expected gets passed to calculate
        expected_inputs: Vec<InputId>,
        // contains both static and dynamic inputs,
        // all dynamic inputs get pre calculated, a loop is detected
        #[serde(skip)]
        lambda: Box<fn(inputs: HashMap<InputId, InputValue>) -> InputValue>,
        // mock function to test in the web editor
        mock_wasm_base64: String,
        mock_wasm_hash: String
    },

    /// Runs `nodes` once per candidate and keeps the candidate with the best `score`. Every
    /// candidate sees the variables of the loops around it as they were when the search began.
    /// Inside, `candidate` is the candidate's number (1…n). Outside, only the winner's `outputs`
    /// are readable, plus `<loop>.winner` and, for a range, `<loop>.<range id>`.
    SearchLoop {
        compare_by: CompareBy,
        best_output: InputId,
        candidates: Candidates,
        nodes: Vec<AlgorithmNode>,
        outputs: Vec<Output>,
    },

    /// Runs `nodes` until a run after which any of
    /// `break_when` holds: that run is the last. Its `variables` carry values from one run to the
    /// next: blocks inside, nested loops included, read them as `<loop>.<name>`. They are written
    /// only between runs, so every block in a run sees the same values. Outside, only `outputs`
    /// from the last run are readable.
    RepeatLoop {
        variables: HashMap<InputId, InputValue>,
        break_when: Vec<BreakRule>,
        nodes: Vec<AlgorithmNode>,
        outputs: Vec<Output>,
    },

    ChangeVariable {
        // overrides key with value
        variables: HashMap<InputId, InputId>,
        outputs: Vec<Output>,
    }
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

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Candidates {
    /// Each candidate connects its own slots, one input per slot; none means not connected.
    Listed {
        candidates: Vec<Candidate>,
    },

    /// One candidate per value of the range; the loop's inputs are shared by all of them.
    Ranged{
        start: InputId,
        end: InputId,
        interval: InputId
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Candidate {
    pub id: String,
    /// inner inputId = outer inputId
    pub inputs: HashMap<InputId, InputId>,
}

/// Stops a repeat loop after a run: `input_id`, a block (or a loop output) inside the loop or one
/// of the loop's variables as that run updated it, compared by `condition` with `value`.
#[derive(Debug, Clone, PartialEq)]
pub struct BreakRule {
    pub condition: BreakCondition,
    pub input_id: InputId,
    pub compared_to: InputId,
}

/// What the canvas around a loop reads as `<loop>.<name>`: the value of `from`, a block (or a
/// loop's output) inside, after the last run, or in the winning candidate.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Output {
    pub name: InputId,
    pub from: InputId,
}

#[derive(Debug, Clone, PartialEq)]
pub enum LoadOutcome {
    Found(AlgorithmVO),
    Missing,
}