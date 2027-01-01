/// Why a definition's JSON didn't turn into its DTOs. The reason quotes the JSON, which anyone may
/// have written, so it comes with control characters replaced, cut short.
#[derive(Debug, Clone, PartialEq, thiserror::Error)]
#[cfg_attr(feature = "uniffi", derive(uniffi::Error), uniffi(flat_error))]
pub enum JsonError {
    #[error("{reason}")]
    Unreadable { reason: String },
}
