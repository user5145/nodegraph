use crate::{AlgorithmDto, AlgorithmParamsDto};
use crate::vo::RunOutcome;
use super::domain_trait::ExecuteService;
use super::algorithm_agg_root_factory::AlgorithmAggRootFactory;

pub(crate) struct ExecuteServiceImpl {
    factory: AlgorithmAggRootFactory
}

impl ExecuteServiceImpl {
    pub(crate) fn new() -> Self {
        Self {
            factory: AlgorithmAggRootFactory::new(),
        }
    }
}

impl ExecuteService for ExecuteServiceImpl {
    fn run(&self, algorithm: AlgorithmDto, params: &AlgorithmParamsDto, mock_host: bool) -> RunOutcome {
        todo!()
    }
}
