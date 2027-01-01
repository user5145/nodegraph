/// A value passed between blocks. Numbers only for now; other kinds are added as more variants.
#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Enum))]
#[derive(serde::Deserialize)]
#[serde(tag = "kind", content = "value")]
pub enum InputValueDto {
    NumberValue(f64),
}

impl InputValueDto {
    pub(crate) fn number(&self) -> f64 {
        match self {
            Self::NumberValue(number) => *number,
        }
    }
}
