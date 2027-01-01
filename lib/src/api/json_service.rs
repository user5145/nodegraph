use crate::domain::Problems;
use crate::{AlgorithmDto, JsonDto, JsonError};

/// Turns a definition's JSON, as the editor exports it, into its DTOs, in the shape their serde
/// attributes give; validate and run them with the facade.
///
/// Nesting is capped, so a deeply nested definition is refused instead of overflowing the stack:
/// serde_json 1.0.158 source, `Deserializer::new` starts with `remaining_depth: 128`; lifting the
/// cap takes its `unbounded_depth` feature, which this crate doesn't turn on.
pub struct JsonService;

impl JsonService {
    // Named as hosts read it: `json_service.from_json(&json)`.
    #[allow(clippy::wrong_self_convention)]
    pub fn from_json(&self, json: &JsonDto) -> Result<AlgorithmDto, JsonError> {
        serde_json::from_str(json).map_err(|error| {
            let problems = Problems::new(vec![format!("the definition isn't JSON of the library's format: {error}")]);
            JsonError::Unreadable { reason: problems.join("\n") }
        })
    }
}
