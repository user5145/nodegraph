use crate::InputId;
use super::problems::Problems;
use super::wasm_hashes::WasmHashes;

/// Checks a block's Wasm against the hash the host passed for it. With `WasmHashes::Crash`, a
/// module that doesn't match, or has no hash, refuses the definition: the host approves the modules
/// it trusts, and nothing else runs.
pub(crate) struct HashService;

impl HashService {
    pub(crate) fn verify(&self, block: &InputId, wasm: &[u8], hashes: WasmHashes<'_>) -> Result<(), Problems> {
        let WasmHashes::Crash(hashes) = hashes else {
            return Ok(());
        };
        match hashes.get(block) {
            Some(hash) if hash.valid(wasm) => Ok(()),
            Some(_) => Err(Problems::new(vec![format!("{block}: its Wasm doesn't match the SHA-256 passed for it")])),
            None => Err(Problems::new(vec![format!("{block}: no SHA-256 was passed for its Wasm")])),
        }
    }
}
