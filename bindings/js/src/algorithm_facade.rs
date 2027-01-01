use nodegraph::{AlgorithmFacade as _, AlgorithmFacadeImpl};
use tsify::{Ts, Tsify};
use wasm_bindgen::prelude::*;

use crate::loop_limit::LoopLimit;
use crate::schema_dto::AlgorithmDto;
use crate::schema_params_dto::AlgorithmParamsDto;
use crate::vo::{RunOutcome, ValidationStatus};

/// The library as JavaScript uses it: make one per loop limit, then validate and run definitions
/// with it. It stores nothing: the caller keeps the definitions.
///
/// A definition or params of the wrong shape throw an `Error` naming the first field that's wrong;
/// everything past the shape, the library checks and reports in the returned value.
#[wasm_bindgen]
pub struct AlgorithmFacade {
    facade: AlgorithmFacadeImpl,
}

// Definitions and params arrive as `Ts<T>`, a plain JS handle, and are read inside each method.
// tsify docs: https://github.com/madonoharu/tsify#why-are-the-wasm_abi-attributes-deprecated
// "`#[tsify(into_wasm_abi, from_wasm_abi)]` moves (de)serialization *into the wasm-bindgen ABI
// boundary*, and that boundary cannot report failure." "`Ts<T>` keeps the boundary infallible [...]
// Deserialization then happens inside your function, where it is an ordinary `Result`".
#[wasm_bindgen]
impl AlgorithmFacade {
    /// `maxLoopRuns` caps both a repeat loop's runs and a search loop's candidates, for every run of
    /// this instance; past it the run stops. A whole number from 0 to 4294967295.
    #[wasm_bindgen(constructor)]
    pub fn new(#[wasm_bindgen(js_name = "maxLoopRuns")] max_loop_runs: f64) -> Result<AlgorithmFacade, JsError> {
        let max_loop_runs = LoopLimit::try_from(max_loop_runs)?;
        Ok(Self {
            facade: AlgorithmFacadeImpl::new(*max_loop_runs),
        })
    }

    pub fn validate(&self, algorithm: Ts<AlgorithmDto>) -> Result<Ts<ValidationStatus>, JsError> {
        let algorithm = algorithm.to_rust()?;
        let status = self.facade.validate(algorithm.into());
        Ok(ValidationStatus::from(status).into_ts()?)
    }

    /// Returns all the steps, not only the final result, to make debugging easier. With `mockHost`,
    /// host blocks run their mock Wasm instead of the lambdas in `params`.
    pub fn run(
        &self,
        algorithm: Ts<AlgorithmDto>,
        params: Ts<AlgorithmParamsDto>,
        #[wasm_bindgen(js_name = "mockHost")] mock_host: bool,
    ) -> Result<Ts<RunOutcome>, JsError> {
        let algorithm = algorithm.to_rust()?;
        let params = params.to_rust()?.into();
        let outcome = self.facade.run(algorithm.into(), &params, mock_host);
        Ok(RunOutcome::from(outcome).into_ts()?)
    }
}
