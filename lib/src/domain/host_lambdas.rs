use std::collections::HashMap;

use crate::{HostDynamicInput, InputId};

/// What runs host blocks while the factory builds them: their mock Wasm, or the lambdas the host
/// passed, by block name.
#[derive(Clone, Copy)]
pub(crate) enum HostLambdas<'a> {
    Mocked,
    Passed(&'a HashMap<InputId, HostDynamicInput>),
}
