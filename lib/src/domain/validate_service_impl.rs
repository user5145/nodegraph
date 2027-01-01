use crate::AlgorithmDto;
use crate::vo::ValidationStatus;
use super::domain_trait::ValidateService;
use super::algorithm_agg_root_factory::AlgorithmAggRootFactory;

pub(crate) struct ValidateServiceImpl {
    factory: AlgorithmAggRootFactory
}

impl ValidateServiceImpl {
    pub(crate) fn new() -> Self {
        Self {
            factory: AlgorithmAggRootFactory::new(),
        }
    }
}

impl ValidateService for ValidateServiceImpl {
    fn validate(&self, algorithm: AlgorithmDto) -> ValidationStatus {
        todo!()
    }
}
