use std::collections::HashMap;

use crate::{InputId, OutputDto};

pub(crate) struct ChangeVariable {
    /// Variable name → the id whose value replaces it.
    pub(crate) variables: HashMap<InputId, InputId>,
    pub(crate) outputs: Vec<OutputDto>,
}
