use nodegraph as lib;
use serde::{Deserialize, Serialize};
use tsify::Tsify;

/// A value passed between blocks. Numbers only for now; other kinds are added as more variants.
#[derive(Tsify, Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(tag = "kind", rename_all_fields = "camelCase")]
pub enum InputValueDto {
    NumberValue { number: f64 },
}

impl From<InputValueDto> for lib::InputValueDto {
    fn from(value: InputValueDto) -> Self {
        match value {
            InputValueDto::NumberValue { number } => Self::NumberValue(number),
        }
    }
}

impl From<lib::InputValueDto> for InputValueDto {
    fn from(value: lib::InputValueDto) -> Self {
        match value {
            lib::InputValueDto::NumberValue(number) => Self::NumberValue { number },
        }
    }
}
