use std::collections::HashMap;

use nodegraph as lib;
use serde::Deserialize;
use tsify::Tsify;

use crate::input_value_dto::InputValueDto;
use crate::vo::{AxisId, BreakCondition, CompareBy, InputId, Interpolation, OutOfRangePolicy, PointValue};

/// A definition as submitted or stored: configuration only, it can't run without
/// `AlgorithmParamsDto`.
#[derive(Tsify, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AlgorithmDto {
    nodes: Vec<AlgorithmNodeDto>,
}

impl From<AlgorithmDto> for lib::AlgorithmDto {
    fn from(algorithm: AlgorithmDto) -> Self {
        Self {
            nodes: algorithm.nodes.into_iter().map(Into::into).collect(),
        }
    }
}

/// Other blocks read this block's value by `name`; a loop's values are read as `<loop>.<output>`.
/// `input` is positional and used by thresholds, sums, products, divisions, lambdas and variable
/// changes (the value they pass through) only: tables read through their axes, loops through their
/// own fields. `minWidth` and `minHeight` are the least size the editor draws the block at, 0 for
/// none: it grows past them to fit what it holds.
#[derive(Tsify, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct AlgorithmNodeDto {
    name: InputId,
    /// The library's `kind`, named `type` as in the JSON definition.
    #[serde(rename = "type")]
    kind: NodeKindDto,
    input: Vec<InputId>,
    ui_pos_x: f64,
    ui_pos_y: f64,
    min_width: f64,
    min_height: f64,
}

impl From<AlgorithmNodeDto> for lib::AlgorithmNodeDto {
    fn from(node: AlgorithmNodeDto) -> Self {
        Self {
            name: node.name.into(),
            kind: node.kind.into(),
            input: node.input.into_iter().map(Into::into).collect(),
            ui_pos_x: node.ui_pos_x,
            ui_pos_y: node.ui_pos_y,
            min_width: node.min_width,
            min_height: node.min_height,
        }
    }
}

#[derive(Tsify, Deserialize, Debug, Clone)]
#[tsify(hashmap_as_object)]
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

    /// The total of every input, each counted as often as it is listed. `unitLabel` names the
    /// total's unit.
    Sum { unit_label: String },

    /// The product of every input, each counted as often as it is listed. `unitLabel` names the
    /// product's unit.
    Multiply { unit_label: String },

    /// Input #0 divided by every input after it, left to right. A divisor of 0 is out of range: it
    /// rules out only the candidate it happens in. `unitLabel` names the quotient's unit.
    Divide { unit_label: String },

    /// Passes the inputs listed in `expectedInputs` to the `calculate` export of its own Wasm module
    /// (bytes or text).
    WasmDynamicBlock {
        expected_inputs: Vec<InputId>,
        // A Uint8Array reaches serde as bytes, which only an explicit bytes field reads.
        // serde-wasm-bindgen docs: https://docs.rs/serde-wasm-bindgen/0.6.5/src/serde_wasm_bindgen/de.rs.html
        // "Serde expects `visit_byte_buf` to be called only in response to an explicit
        // `deserialize_bytes`" "`Uint8Array`, `Array` - copied to a newly created `Vec<u8>` on the
        // Rust side."
        #[serde(with = "serde_bytes")]
        #[tsify(type = "Uint8Array")]
        calculate_wasm: Vec<u8>,
        wasm_hash: String,
    },

    /// Passes the variables it sees and its inputs to the host's lambda of the block's name.
    /// `mockWasm` runs instead while validating and when the run mocks the host, as the web editor
    /// does.
    HostDynamicBlock {
        expected_inputs: Vec<InputId>,
        #[serde(with = "serde_bytes")]
        #[tsify(type = "Uint8Array")]
        mock_wasm: Vec<u8>,
        mock_wasm_hash: String,
    },

    /// Runs `nodes` once per candidate and keeps the candidate with the best `bestOutput`. Every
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

    /// Runs `nodes` until a run after which any of `breakWhen` holds: that run is the last. Its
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

    /// Gives the blocks downstream their own copy of the variables, each key set to the value of the
    /// id it maps to, and passes input #0 through.
    ChangeVariable { variables: HashMap<InputId, InputId> },
}

impl From<NodeKindDto> for lib::NodeKindDto {
    fn from(kind: NodeKindDto) -> Self {
        match kind {
            NodeKindDto::Axes { axes, output_axis, points, interpolation, out_of_range } => Self::Axes {
                axes: axes.into_iter().map(Into::into).collect(),
                output_axis: output_axis.into(),
                points: points.into_iter().map(Into::into).collect(),
                interpolation: interpolation.into(),
                out_of_range: out_of_range.into(),
            },
            NodeKindDto::Threshold { value, unit_label } => Self::Threshold { value, unit_label },
            NodeKindDto::Constant { value, unit_label } => Self::Constant { value, unit_label },
            NodeKindDto::Sum { unit_label } => Self::Sum { unit_label },
            NodeKindDto::Multiply { unit_label } => Self::Multiply { unit_label },
            NodeKindDto::Divide { unit_label } => Self::Divide { unit_label },
            NodeKindDto::WasmDynamicBlock { expected_inputs, calculate_wasm, wasm_hash } => Self::WasmDynamicBlock {
                expected_inputs: expected_inputs.into_iter().map(Into::into).collect(),
                calculate_wasm,
                wasm_hash,
            },
            NodeKindDto::HostDynamicBlock { expected_inputs, mock_wasm, mock_wasm_hash } => Self::HostDynamicBlock {
                expected_inputs: expected_inputs.into_iter().map(Into::into).collect(),
                mock_wasm,
                mock_wasm_hash,
            },
            NodeKindDto::SearchLoop { compare_by, best_output, candidates, nodes, outputs } => Self::SearchLoop {
                compare_by: compare_by.into(),
                best_output: best_output.into(),
                candidates: candidates.into(),
                nodes: nodes.into_iter().map(Into::into).collect(),
                outputs: outputs.into_iter().map(Into::into).collect(),
            },
            NodeKindDto::RepeatLoop { variables, break_when, nodes, outputs } => Self::RepeatLoop {
                variables: variables.into_iter().map(|(id, value)| (id.into(), value.into())).collect(),
                break_when: break_when.into_iter().map(Into::into).collect(),
                nodes: nodes.into_iter().map(Into::into).collect(),
                outputs: outputs.into_iter().map(Into::into).collect(),
            },
            NodeKindDto::ChangeVariable { variables } => Self::ChangeVariable {
                variables: variables.into_iter().map(|(changed, read)| (changed.into(), read.into())).collect(),
            },
        }
    }
}

/// `inputId` is null on the output axis; a null clamp bound means no limit on that side.
#[derive(Tsify, Deserialize, Debug, Clone)]
#[tsify(missing_as_null)]
#[serde(rename_all = "camelCase")]
pub struct AxisDto {
    name_id: AxisId,
    input_id: Option<InputId>,
    clamp_max_value: Option<f64>,
    clamp_min_value: Option<f64>,
    unit_label: String,
}

impl From<AxisDto> for lib::AxisDto {
    fn from(axis: AxisDto) -> Self {
        Self {
            name_id: axis.name_id.into(),
            input_id: axis.input_id.map(Into::into),
            clamp_max_value: axis.clamp_max_value,
            clamp_min_value: axis.clamp_min_value,
            unit_label: axis.unit_label,
        }
    }
}

#[derive(Tsify, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct PointDto {
    coord: Vec<PointValue>,
}

impl From<PointDto> for lib::PointDto {
    fn from(point: PointDto) -> Self {
        Self {
            coord: point.coord.into_iter().map(Into::into).collect(),
        }
    }
}

#[derive(Tsify, Deserialize, Debug, Clone)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
pub enum CandidatesDto {
    /// Each candidate connects its own slots, one input per slot; none means not connected.
    Listed { candidates: Vec<CandidateDto> },

    /// One candidate per value of the range, read inside as `candidate`; start, end and interval
    /// are read around the loop when it starts.
    Ranged {
        start: InputId,
        end: InputId,
        interval: InputId,
    },
}

impl From<CandidatesDto> for lib::CandidatesDto {
    fn from(candidates: CandidatesDto) -> Self {
        match candidates {
            CandidatesDto::Listed { candidates } => Self::Listed {
                candidates: candidates.into_iter().map(Into::into).collect(),
            },
            CandidatesDto::Ranged { start, end, interval } => Self::Ranged {
                start: start.into(),
                end: end.into(),
                interval: interval.into(),
            },
        }
    }
}

/// `inputs` maps each inner input id to the outer input id it reads.
#[derive(Tsify, Deserialize, Debug, Clone)]
#[tsify(hashmap_as_object)]
#[serde(rename_all = "camelCase")]
pub struct CandidateDto {
    id: String,
    inputs: HashMap<InputId, InputId>,
}

impl From<CandidateDto> for lib::CandidateDto {
    fn from(candidate: CandidateDto) -> Self {
        Self {
            id: candidate.id,
            inputs: candidate.inputs.into_iter().map(|(inner, outer)| (inner.into(), outer.into())).collect(),
        }
    }
}

/// Stops a repeat loop after a run: the value of `inputId` compared by `condition` with the value
/// of `comparedTo`. A variable is read as that run left it.
#[derive(Tsify, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BreakRuleDto {
    condition: BreakCondition,
    input_id: InputId,
    compared_to: InputId,
}

impl From<BreakRuleDto> for lib::BreakRuleDto {
    fn from(rule: BreakRuleDto) -> Self {
        Self {
            condition: rule.condition.into(),
            input_id: rule.input_id.into(),
            compared_to: rule.compared_to.into(),
        }
    }
}

/// What the canvas around a loop reads as `<loop>.<name>`: the value of `from`, a block (or a
/// loop's output) inside, after the last run, or in the winning candidate.
#[derive(Tsify, Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct OutputDto {
    name: InputId,
    from: InputId,
}

impl From<OutputDto> for lib::OutputDto {
    fn from(output: OutputDto) -> Self {
        Self {
            name: output.name.into(),
            from: output.from.into(),
        }
    }
}
