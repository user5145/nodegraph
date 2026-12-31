use crate::vo::AxisId;

#[derive(Debug, Clone, PartialEq)]
pub struct PointValue {
    pub value: f64,
    pub axis_id: AxisId,
}
