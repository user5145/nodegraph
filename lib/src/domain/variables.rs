use std::collections::HashMap;
use derive_more::Deref;

use crate::{InputId, InputValueDto, VariableDto};

/// One copy of the variables. A change never edits a copy, it makes a new one: nodes on other
/// pipes keep reading the values they had.
#[derive(Debug, Clone, Default, PartialEq, Deref)]
pub(crate) struct Variables(HashMap<InputId, InputValueDto>);

impl Variables {
    pub(crate) fn new(values: HashMap<InputId, InputValueDto>) -> Self {
        Self(values)
    }

    /// A name this copy doesn't have yet is added.
    pub(crate) fn changed(&self, changes: Vec<VariableDto>) -> Self {
        let mut values = self.0.clone();
        for change in changes {
            values.insert(change.id, change.value);
        }
        Self(values)
    }
}
