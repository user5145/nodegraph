use crate::{InputId, InputValueDto};

/// One value a block reads, with the id it was read by. Blocks get a list, not a map: divisions and
/// thresholds read by position, and a sum counts an input listed twice twice.
pub(crate) struct BlockInput {
    pub(crate) id: InputId,
    pub(crate) value: InputValueDto,
}
