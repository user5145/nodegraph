use std::collections::{HashMap, HashSet};

use crate::{AxisDto, InputId, InputValueDto, PointDto};
use crate::vo::{AxisId, Interpolation, NodeResult, OutOfRangePolicy};
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

/// A lookup table. Bounds each input by its axis, interpolates between the points, bounds the
/// output. Step: a point covers inputs up to and including its own; past the last point the value
/// freezes. Linear: straight lines between points; past either end the edge line goes on. Two or
/// more input axes interpolate one axis at a time, so they need a full grid of points.
pub(crate) struct AxesBlock {
    axes: Vec<AxisDto>,
    output_axis: AxisId,
    points: Vec<PointDto>,
    interpolation: Interpolation,
    out_of_range: OutOfRangePolicy,
}

/// A point as the lookup reads it: its inputs in input-axis order, and its output.
struct Row {
    inputs: Vec<f64>,
    output: f64,
}

/// One point along the axis being interpolated: what the remaining axes come to there.
struct Knot {
    x: f64,
    y: f64,
}

impl AxesBlock {
    pub(crate) fn new(
        axes: Vec<AxisDto>,
        output_axis: AxisId,
        points: Vec<PointDto>,
        interpolation: Interpolation,
        out_of_range: OutOfRangePolicy,
    ) -> Self {
        Self { axes, output_axis, points, interpolation, out_of_range }
    }

    fn input_axes(&self) -> Vec<&AxisDto> {
        self.axes.iter().filter(|axis| axis.name_id != self.output_axis).collect()
    }

    /// Bounds are inclusive and each one optional; the table's one policy decides what crossing
    /// them means.
    fn bounded(&self, value: f64, axis: &AxisDto) -> Result<f64, String> {
        let below = axis.clamp_min_value.filter(|min| value < *min);
        let above = axis.clamp_max_value.filter(|max| value > *max);
        let Some(bound) = below.or(above) else { return Ok(value) };
        match self.out_of_range {
            OutOfRangePolicy::Off => Ok(value),
            OutOfRangePolicy::Clamp => Ok(bound),
            OutOfRangePolicy::Error => Err(format!(
                "{} = {} {} is {} {}",
                axis.name_id.as_str(),
                value,
                axis.unit_label,
                if below.is_some() { "below min" } else { "above max" },
                bound
            )),
        }
    }

    /// Points missing a value on some axis can't be read, so they're left out.
    fn rows(&self, input_axes: &[&AxisDto]) -> Vec<Row> {
        self.points
            .iter()
            .filter_map(|point| {
                let by_axis: HashMap<&AxisId, f64> = point.coord.iter().map(|value| (&value.axis_id, value.value)).collect();
                let inputs: Vec<f64> = input_axes.iter().filter_map(|axis| by_axis.get(&axis.name_id).copied()).collect();
                let output = by_axis.get(&self.output_axis).copied()?;
                (inputs.len() == input_axes.len()).then_some(Row { inputs, output })
            })
            .collect()
    }

    /// Interpolates along the first input axis between what the remaining axes come to.
    fn interpolate(&self, mut rows: Vec<Row>, xs: &[f64]) -> f64 {
        let Some((x, rest)) = xs.split_first() else {
            return rows.first().map_or(f64::NAN, |row| row.output);
        };
        let first_input = |row: &Row| row.inputs.first().copied().unwrap_or(f64::NAN);
        rows.sort_by(|a, b| first_input(a).total_cmp(&first_input(b)));
        let knots: Vec<Knot> = rows
            .chunk_by(|a, b| first_input(a) == first_input(b))
            .map(|group| Knot {
                x: group.first().map_or(f64::NAN, first_input),
                y: self.interpolate(
                    group.iter().map(|row| Row { inputs: row.inputs.iter().skip(1).copied().collect(), output: row.output }).collect(),
                    rest,
                ),
            })
            .collect();
        self.along(&knots, *x)
    }

    fn along(&self, knots: &[Knot], x: f64) -> f64 {
        // The first knot at or past x; knots are sorted by x.
        let right = knots.partition_point(|knot| knot.x < x);
        match self.interpolation {
            Interpolation::Step => knots.get(right).or(knots.last()).map_or(f64::NAN, |knot| knot.y),
            Interpolation::Linear if knots.len() < 2 => knots.first().map_or(f64::NAN, |knot| knot.y),
            Interpolation::Linear => {
                let right = right.clamp(1, knots.len().saturating_sub(1));
                match (knots.get(right - 1), knots.get(right)) {
                    (Some(a), Some(b)) if b.x == a.x => b.y,
                    (Some(a), Some(b)) => a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x),
                    _ => f64::NAN,
                }
            }
        }
    }

    fn duplicates<'a>(&self, names: Vec<&'a AxisId>) -> Vec<&'a AxisId> {
        let mut counts: HashMap<&AxisId, usize> = HashMap::new();
        for name in &names {
            *counts.entry(*name).or_default() += 1;
        }
        let mut reported = HashSet::new();
        names.into_iter().filter(|name| counts.get(name).is_some_and(|count| *count > 1) && reported.insert(*name)).collect()
    }

    fn point_problems(&self) -> Vec<String> {
        let axis_names: Vec<&AxisId> = self.axes.iter().map(|axis| &axis.name_id).collect();
        self.points
            .iter()
            .enumerate()
            .flat_map(|(index, point)| {
                let number = index + 1;
                let named: Vec<&AxisId> = point.coord.iter().map(|value| &value.axis_id).collect();
                let present: HashSet<&AxisId> = named.iter().copied().collect();
                let missing = axis_names
                    .iter()
                    .filter(|name| !present.contains(*name))
                    .map(move |name| format!("point {number} has no value for {}", name.as_str()));
                let twice = self.duplicates(named).into_iter().map(move |name| format!("point {number} has two values for {}", name.as_str()));
                let not_numbers = point
                    .coord
                    .iter()
                    .filter(|value| !value.value.is_finite())
                    .map(move |value| format!("point {number} has no number for {}", value.axis_id.as_str()));
                missing.chain(twice).chain(not_numbers).collect::<Vec<_>>()
            })
            .collect()
    }

    fn grid_problems(&self, input_axes: &[&AxisDto]) -> Vec<String> {
        // Bit patterns stand in for the numbers: f64 can't be hashed.
        let combinations: Vec<Vec<Option<u64>>> = self
            .points
            .iter()
            .map(|point| {
                let by_axis: HashMap<&AxisId, u64> = point.coord.iter().map(|value| (&value.axis_id, value.value.to_bits())).collect();
                input_axes.iter().map(|axis| by_axis.get(&axis.name_id).copied()).collect()
            })
            .collect();
        let distinct: HashSet<&Vec<Option<u64>>> = combinations.iter().collect();
        let expected: usize = (0..input_axes.len())
            .map(|axis| combinations.iter().map(|combination| combination.get(axis)).collect::<HashSet<_>>().len())
            .product();
        let mut problems = Vec::new();
        if self.points.is_empty() {
            problems.push("a table needs at least one point".to_string());
        }
        if self.interpolation == Interpolation::Linear && self.points.len() < 2 {
            problems.push("linear interpolation needs at least 2 points".to_string());
        }
        if distinct.len() < combinations.len() {
            problems.push("two points share the same inputs".to_string());
        }
        if input_axes.len() >= 2 && distinct.len() != expected {
            problems.push(format!("incomplete grid, {} of {expected} input combinations have a point", distinct.len()));
        }
        problems
    }
}

impl BlockTrait for AxesBlock {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult {
        let input_axes = self.input_axes();
        if inputs.len() != input_axes.len() {
            return NodeResult::Error {
                reason: format!("the table reads {} inputs for {} input axes", inputs.len(), input_axes.len()),
            };
        }
        let mut bounded_inputs = Vec::with_capacity(inputs.len());
        for (axis, input) in input_axes.iter().zip(inputs) {
            match self.bounded(input.value.number(), axis) {
                Ok(value) => bounded_inputs.push(value),
                Err(reason) => return NodeResult::OutOfRange { reason },
            }
        }
        let output = self.interpolate(self.rows(&input_axes), &bounded_inputs);
        if !output.is_finite() {
            return NodeResult::Error { reason: "the table has no complete points".to_string() };
        }
        let Some(output_axis) = self.axes.iter().find(|axis| axis.name_id == self.output_axis) else {
            return NodeResult::Error { reason: format!("output_axis {} isn't one of its axes", self.output_axis.as_str()) };
        };
        match self.bounded(output, output_axis) {
            Ok(value) => NodeResult::Success(InputValueDto::NumberValue(value)),
            Err(reason) => NodeResult::OutOfRange { reason: format!("output {reason}") },
        }
    }

    /// Tables read through their axes, so `input` isn't theirs to check.
    fn problems(&self, _input: &[InputId]) -> Vec<String> {
        let Some(output) = self.axes.iter().find(|axis| axis.name_id == self.output_axis) else {
            return vec![format!("output_axis {} isn't one of its axes", self.output_axis.as_str())];
        };
        let input_axes = self.input_axes();
        let mut problems: Vec<String> = self.duplicates(self.axes.iter().map(|axis| &axis.name_id).collect())
            .into_iter()
            .map(|name| format!("two axes are named {}", name.as_str()))
            .collect();
        if output.input_id.is_some() {
            problems.push("the output axis reads nothing, so its input_id must be empty".to_string());
        }
        if input_axes.is_empty() {
            problems.push("a table needs at least one input axis".to_string());
        }
        problems.extend(
            input_axes
                .iter()
                .filter(|axis| axis.input_id.is_none())
                .map(|axis| format!("input axis {} reads nothing", axis.name_id.as_str())),
        );
        problems.extend(
            self.axes
                .iter()
                .filter(|axis| matches!((axis.clamp_min_value, axis.clamp_max_value), (Some(min), Some(max)) if min > max))
                .map(|axis| format!("axis {} has min above max", axis.name_id.as_str())),
        );
        problems.extend(self.point_problems());
        problems.extend(self.grid_problems(&input_axes));
        problems
    }
}
