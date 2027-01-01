use crate::{CandidatesDto, InputId, OutputDto};
use crate::vo::CompareBy;
use super::algorithm_node::AlgorithmNode;

pub(crate) struct SearchLoop {
    pub(crate) compare_by: CompareBy,
    pub(crate) best_output: InputId,
    pub(crate) candidates: CandidatesDto,
    pub(crate) nodes: Vec<AlgorithmNode>,
    pub(crate) outputs: Vec<OutputDto>,
}
