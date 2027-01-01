use std::collections::HashMap;
use std::rc::Rc;

use derive_more::Deref;
use nodegraph as lib;
use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

use crate::input_value_dto::InputValueDto;
use crate::vo::InputId;

#[wasm_bindgen(typescript_custom_section)]
const HOST_DYNAMIC_INPUT: &str = r#"
/**
 * Works out a host block's value for the library: gets the variables the block sees and the block's
 * inputs, by name in one object (an input wins over a variable of the same name). It must return
 * synchronously; a throw stops the run with the thrown error's message.
 */
export type HostDynamicInput = (inputs: Record<InputId, InputValueDto>) => InputValueDto;
"#;

/// A JavaScript function for a host block, kept as the JS value it was passed as.
#[derive(Deserialize, Deref)]
pub struct HostLambda(
    // serde-wasm-bindgen docs: https://docs.rs/serde-wasm-bindgen/0.6.5/serde_wasm_bindgen/preserve/index.html
    // "Serialization and deserialization functions that pass JavaScript objects through unchanged."
    #[serde(with = "serde_wasm_bindgen::preserve")] js_sys::Function<fn(JsValue) -> JsValue>,
);

impl From<HostLambda> for lib::HostDynamicInput {
    fn from(lambda: HostLambda) -> Self {
        Rc::new(move |inputs| lambda.calculate(inputs))
    }
}

impl HostLambda {
    /// The reasons end up after "its lambda failed: " in the run's outcome.
    fn calculate(&self, inputs: HashMap<lib::InputId, lib::InputValueDto>) -> Result<lib::InputValueDto, String> {
        let inputs: HashMap<InputId, InputValueDto> =
            inputs.into_iter().map(|(id, value)| (id.into(), value.into())).collect();
        let as_object = serde_wasm_bindgen::Serializer::new().serialize_maps_as_objects(true);
        let inputs = inputs
            .serialize(&as_object)
            .map_err(|error| format!("its inputs couldn't be handed over: {error}"))?;
        let returned = self.call(&JsValue::NULL, (&inputs,)).map_err(|thrown| {
            thrown
                .dyn_ref::<js_sys::Error>()
                .map(|error| String::from(error.message()))
                .or_else(|| thrown.as_string())
                .unwrap_or_else(|| "it threw something other than an Error or a string".to_string())
        })?;
        let value: InputValueDto = serde_wasm_bindgen::from_value(returned)
            .map_err(|error| format!("it didn't return an InputValueDto: {error}"))?;
        Ok(value.into())
    }
}
