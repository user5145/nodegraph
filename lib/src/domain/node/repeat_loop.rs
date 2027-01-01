use std::collections::HashMap;

use crate::{BreakRuleDto, InputId, InputValueDto, OutputDto};
use super::algorithm_node::AlgorithmNode;

pub(crate) struct RepeatLoop {
    /// The values the first run sees.
    pub(crate) variables: HashMap<InputId, InputValueDto>,
    pub(crate) break_when: Vec<BreakRuleDto>,
    pub(crate) nodes: Vec<AlgorithmNode>,
    pub(crate) outputs: Vec<OutputDto>,
}
