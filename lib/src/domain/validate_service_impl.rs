use std::collections::HashMap;

use crate::AlgorithmDto;
use crate::vo::{HashStrategy, ValidationStatus};
use super::domain_trait::ValidateService;
use super::algorithm_agg_root_factory::AlgorithmAggRootFactory;

pub(crate) struct ValidateServiceImpl {
    factory: AlgorithmAggRootFactory
}

impl ValidateServiceImpl {
    pub(crate) fn new(max_loop_runs: u32) -> Self {
        Self {
            factory: AlgorithmAggRootFactory::new(max_loop_runs),
        }
    }
}

impl ValidateService for ValidateServiceImpl {
    /// Builds with the mocks in place of host lambdas, so validating needs none.
    fn validate(&self, algorithm: AlgorithmDto) -> ValidationStatus {
        match self.factory.create(algorithm, &HashMap::new(), true, &HashMap::new(), HashStrategy::Off) {
            Ok(aggregate) => aggregate.validate(),
            Err(problem) => problem,
        }
    }
}
