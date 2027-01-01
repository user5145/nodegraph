use std::collections::HashMap;
use std::rc::Rc;
use crate::{InputId, InputValueDto};

/// A function the host runs on the library's behalf, for the host block of the same name. It gets
/// the variables the block sees and the block's inputs, by name in one map (an input wins over a
/// variable of the same name), and returns one value, or why it couldn't (the run then stops).
/// A closure, not a plain `fn`, because the JVM and browser bindings must capture their own state
/// (a JNI env, a JavaScript callback). `Rc` lets the library keep its own handle while the host
/// only lends the params; it also keeps a run on one thread.
pub type HostDynamicInput = Rc<dyn Fn(HashMap<InputId, InputValueDto>) -> Result<InputValueDto, String>>;

/// What one run needs besides the definition: the inputs and lambdas it reads. A definition never
/// stores these.
pub struct AlgorithmParamsDto {
    pub variables: HashMap<InputId, InputValueDto>,
    pub host_dynamic_inputs: HashMap<InputId, HostDynamicInput>
}