use crate::InputId;
use crate::vo::NodeResult;

/// Compares input #0 with `value` using >: passes on input #1 when above, input #2 otherwise. It's
/// no block: the canvas run reads what it compares first, so the input it doesn't pass on never runs.
pub(crate) struct ThresholdBlock {
    value: f64,
}

impl ThresholdBlock {
    pub(crate) fn new(value: f64) -> Self {
        Self { value }
    }

    /// The input passed on when input #0 is `compared`; none when the threshold lacks it.
    pub(crate) fn chosen_input<'a>(&self, input: &'a [InputId], compared: f64) -> Option<&'a InputId> {
        input.get(if compared > self.value { 1 } else { 2 })
    }

    pub(crate) fn missing_inputs(&self, input: &[InputId]) -> NodeResult {
        NodeResult::Error { reason: self.input_count_problem(input) }
    }

    pub(crate) fn problems(&self, input: &[InputId]) -> Vec<String> {
        if input.len() == 3 { Vec::new() } else { vec![self.input_count_problem(input)] }
    }

    fn input_count_problem(&self, input: &[InputId]) -> String {
        format!("a threshold needs 3 inputs (compared, if above, otherwise); it has {}", input.len())
    }
}
