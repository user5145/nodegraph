use std::collections::HashMap;

use crate::{BreakRuleDto, InputId, InputValueDto, OutputDto};
use super::algorithm_node::AlgorithmNode;

pub(crate) struct RepeatLoop {
    /// The loop's own variables as the first run sees them, on top of the copy the loop received.
    pub(crate) variables: HashMap<InputId, InputValueDto>,
    pub(crate) break_when: Vec<BreakRuleDto>,
    pub(crate) nodes: Vec<AlgorithmNode>,
    pub(crate) outputs: Vec<OutputDto>,
}
