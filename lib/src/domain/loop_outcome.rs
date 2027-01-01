use std::collections::HashMap;

use crate::{InputId, InputValueDto};
use crate::vo::{NodeResult, Step};

/// A finished loop: its result, the values it gives the canvas around it by output name (read there
/// as `<loop>.<name>`), and its step for the trace.
pub(crate) struct LoopOutcome {
    pub(crate) result: NodeResult,
    pub(crate) exports: HashMap<InputId, InputValueDto>,
    pub(crate) step: Step,
}
