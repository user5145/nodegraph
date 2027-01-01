use derive_more::Deref;
use wasm_bindgen::JsError;

/// How often a loop may run, taken as a JavaScript number and checked: a `u32` parameter would cut
/// any number to 32 bits instead of refusing it, so -1 would become a limit of 4294967295.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deref)]
pub struct LoopLimit(u32);

impl TryFrom<f64> for LoopLimit {
    type Error = JsError;

    fn try_from(runs: f64) -> Result<Self, Self::Error> {
        let is_whole_u32 = runs.fract() == 0.0 && (0.0..=f64::from(u32::MAX)).contains(&runs);
        if is_whole_u32 {
            Ok(Self(runs as u32))
        } else {
            Err(JsError::new(&format!("maxLoopRuns must be a whole number from 0 to {}; got {runs}", u32::MAX)))
        }
    }
}
