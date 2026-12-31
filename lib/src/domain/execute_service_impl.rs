use super::domain_trait::ExecuteService;
use super::algorithm_agg_root_factory::AlgorithmAggRootFactory;

struct ExecuteServiceImpl {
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
    fn run(&self) {
        todo!()
    }
}