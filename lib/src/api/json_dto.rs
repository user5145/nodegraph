use derive_more::Deref;

/// A definition as JSON text, as the editor exports it: the DTOs' own shape.
#[derive(Debug, Clone, PartialEq, Eq, Deref)]
pub struct JsonDto(String);

#[cfg(feature = "uniffi")]
uniffi::custom_newtype!(JsonDto, String);

impl JsonDto {
    pub fn new(json: impl Into<String>) -> Self {
        Self(json.into())
    }
}
