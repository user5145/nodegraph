use std::collections::HashMap;
use std::rc::Rc;

use nodegraph::{HostDynamicInput, InputId, InputValueDto};

/// A host block's lambda, written in JavaScript: it gets the variables the block sees and the
/// block's inputs, by name in one map (an input wins over a variable of the same name), and returns
/// the block's value. It must return synchronously; a throw stops the run with what was thrown.
///
/// It must not call `run` on a facade while that facade's run is calling it.
// ubrn docs: https://jhugman.github.io/uniffi-bindgen-react-native/reference/wasm2/reference.html
// "A callback that calls back into the same Rust function while the outer call is still on the
// stack would corrupt that call."
// `Send + Sync` because UniFFI asks for them on every target but wasm32, and `cargo test` is native.
#[uniffi::export(callback_interface)]
pub trait HostLambda: Send + Sync {
    fn calculate(&self, inputs: HashMap<InputId, InputValueDto>) -> Result<InputValueDto, HostLambdaError>;
}

impl dyn HostLambda {
    /// The lambda as the library calls it; what it threw becomes the reason the run stops.
    pub(crate) fn into_host_dynamic_input(self: Box<Self>) -> HostDynamicInput {
        Rc::new(move |inputs| self.calculate(inputs).map_err(|error| error.to_string()))
    }
}

#[derive(Debug, thiserror::Error, uniffi::Error)]
pub enum HostLambdaError {
    #[error("{reason}")]
    Failed { reason: String },
}

/// Whatever a JavaScript lambda throws, as text.
impl From<uniffi::UnexpectedUniFFICallbackError> for HostLambdaError {
    fn from(error: uniffi::UnexpectedUniFFICallbackError) -> Self {
        Self::Failed { reason: error.reason }
    }
}
