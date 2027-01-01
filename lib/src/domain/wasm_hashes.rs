use std::collections::HashMap;

use crate::{HashSha256, InputId};

/// What the factory checks each Wasm module against while it builds it: nothing, or the SHA-256
/// the host passed for the module's block, by block name.
#[derive(Clone, Copy)]
pub(crate) enum WasmHashes<'a> {
    Off,
    Crash(&'a HashMap<InputId, HashSha256>),
}
