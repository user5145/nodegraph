use std::collections::HashMap;

use crate::InputId;
use crate::vo::NodeResult;

/// Gives every node downstream of it its own copy of the variables: the copy its pipes brought,
/// with `variables` changed. Nodes upstream of it and on other pipes keep the copy they had. Its
/// value is its `input`, passed through unchanged.
pub(crate) struct ChangeVariable {
    /// Variable name → the id whose value it gets. A name the copy doesn't have yet is added.
    pub(crate) variables: HashMap<InputId, InputId>,
}

impl ChangeVariable {
    pub(crate) fn missing_input(&self) -> NodeResult {
        NodeResult::Error { reason: self.input_count_problem(0) }
    }

    pub(crate) fn problems(&self, input: &[InputId]) -> Vec<String> {
        let mut problems = Vec::new();
        if input.len() != 1 {
            problems.push(self.input_count_problem(input.len()));
        }
        if self.variables.is_empty() {
            problems.push("a variable change needs at least one variable to change".to_string());
        }
        problems.extend(
            self.variables
                .keys()
                .filter(|variable| !variable.is_valid_variable_name())
                .map(|variable| format!("variable \"{}\" isn't a valid name (letters, digits and _, starting with a letter)", variable.as_str())),
        );
        problems
    }

    fn input_count_problem(&self, count: usize) -> String {
        format!("a variable change passes exactly one input through; it has {count}")
    }
}
