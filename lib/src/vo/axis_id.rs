use derive_more::Deref;

/// Names a table axis. Human-readable, for easier debugging.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Deref)]
pub struct AxisId(String);