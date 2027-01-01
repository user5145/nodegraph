use crate::{AxisDto, PointDto};
use crate::vo::{AxisId, Interpolation, NodeResult, OutOfRangePolicy};
use super::block_input::BlockInput;
use super::block_trait::BlockTrait;

pub(crate) struct AxesBlock {
    axes: Vec<AxisDto>,
    output_axis: AxisId,
    points: Vec<PointDto>,
    interpolation: Interpolation,
    out_of_range: OutOfRangePolicy,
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
}

impl BlockTrait for AxesBlock {
    fn run(&self, inputs: &[BlockInput]) -> NodeResult {
        todo!()
    }
}
