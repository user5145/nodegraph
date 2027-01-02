use std::collections::HashMap;

use crate::{vo, InputValueDto};
use vo::*;

pub struct VariableDto {
    pub id: InputId,
    pub value: InputValueDto,
}

/// A definition as submitted or stored: configuration only, it can't run without
/// [`AlgorithmParamsVO`].
#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AlgorithmDto {
    pub nodes: Vec<AlgorithmNodeDto>,
}

/// Other blocks read this block's value by `name`; a loop's values are read as `<loop>.<output>`.
/// `input` is positional and used by thresholds, sums, products, divisions, lambdas and variable
/// changes (the value they pass through) only: tables read through their axes, loops through their
/// own fields. `min_width` and `min_height` are the least size the editor draws the block at, 0 for
/// none: it grows past them to fit what it holds.
#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AlgorithmNodeDto {
    pub name: InputId,
    /// `type` in the JSON definition; `type` is a Rust keyword.
    #[serde(rename = "type")]
    pub kind: NodeKindDto,
    pub input: Vec<InputId>,
    pub ui_pos_x: f64,
    pub ui_pos_y: f64,
    pub min_width: f64,
    pub min_height: f64,
}

#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
#[derive(serde::Deserialize)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
pub enum NodeKindDto {
    Axes {
        axes: Vec<AxisDto>,
        output_axis: AxisId,
        points: Vec<PointDto>,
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
        // A base64 string in JSON, not an array of numbers.
        // serde_with docs: https://docs.rs/serde_with/3.25.0/serde_with/struct.As.html
        // "The `As` type adapter allows using types which implement [`DeserializeAs`] or
        // [`SerializeAs`] in place of serde's `with` annotation."
        #[serde(with = "serde_with::As::<serde_with::base64::Base64>")]
        calculate_wasm: Vec<u8>, //fn(inputs: HashMap<InputId, InputValue>) -> InputValue>,
        /// The source `calculate_wasm` was built from, for the editor; the library never reads it.
        calculate_source: String,
        /// The SHA-256 of `calculate_source` when `calculate_wasm` was built, as 64 lowercase hex
        /// digits, so the editor can tell a source changed since; the library never reads it.
        calculate_source_sha256: String,
    },

    HostDynamicBlock {
        /// only inputs listed as expected gets passed to calculate
        expected_inputs: Vec<InputId>,
        /// contains both static and dynamic inputs,
        /// all dynamic inputs get pre calculated, a loop is detected
        /// mock function to test in the web editor
        #[serde(with = "serde_with::As::<serde_with::base64::Base64>")]
        mock_wasm: Vec<u8>,
        /// The source `mock_wasm` was built from, for the editor; the library never reads it.
        mock_source: String,
        /// The SHA-256 of `mock_source` when `mock_wasm` was built, as 64 lowercase hex digits, so
        /// the editor can tell a source changed since; the library never reads it.
        mock_source_sha256: String,
    },

    /// Runs `nodes` once per candidate and keeps the candidate with the best `best_output`. Every
    /// candidate sees the variables the loop received as they were when the search began. Inside,
    /// `candidate` is the candidate's range value, or for listed candidates its number (1…n).
    /// Outside, only the winner's `outputs` are readable, plus `<loop>.winner`: its `candidate`.
    SearchLoop {
        compare_by: CompareBy,
        best_output: InputId,
        candidates: CandidatesDto,
        nodes: Vec<AlgorithmNodeDto>,
        outputs: Vec<OutputDto>,
    },

    /// Runs `nodes` until a run after which any of `break_when` holds: that run is the last. Its
    /// `variables` carry values from one run to the next: blocks inside, nested loops included,
    /// read them as `<loop>.<name>`. A ChangeVariable inside changes them only for the blocks
    /// downstream of it, and the variables that reach `outputs` are where the next run starts.
    /// Changes never leave the loop: outside, only `outputs` from the last run are readable.
    RepeatLoop {
        variables: HashMap<InputId, InputValueDto>,
        break_when: Vec<BreakRuleDto>,
        nodes: Vec<AlgorithmNodeDto>,
        outputs: Vec<OutputDto>,
    },

    ChangeVariable {
        // overrides key with value
        variables: HashMap<InputId, InputId>,
    }
}

/// `input_id` is none on the output axis; a missing clamp bound means no limit on that side.
#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AxisDto {
    pub name_id: AxisId,
    pub input_id: Option<InputId>,
    pub clamp_max_value: Option<f64>,
    pub clamp_min_value: Option<f64>,
    pub unit_label: String,
}

#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PointDto {
    pub coord: Vec<PointValue>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
#[derive(serde::Deserialize)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
pub enum CandidatesDto {
    /// Each candidate connects its own slots, one input per slot; none means not connected.
    Listed {
        candidates: Vec<CandidateDto>,
    },

    /// One candidate per value of the range, read inside as `candidate`; start, end and interval
    /// are read around the loop when it starts.
    Ranged{
        start: InputId,
        end: InputId,
        interval: InputId
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CandidateDto {
    pub id: String,
    /// inner inputId = outer inputId
    pub inputs: HashMap<InputId, InputId>,
}

/// Stops a repeat loop after a run: the value of `input_id` compared by `condition` with the value
/// of `compared_to`. A variable is read as that run left it.
#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BreakRuleDto {
    pub condition: BreakCondition,
    pub input_id: InputId,
    pub compared_to: InputId,
}

/// What the canvas around a loop reads as `<loop>.<name>`: the value of `from`, a block (or a
/// loop's output) inside, after the last run, or in the winning candidate.
#[derive(Debug, Clone, PartialEq, Eq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Record))]
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OutputDto {
    pub name: InputId,
    pub from: InputId,
}