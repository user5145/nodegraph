use std::collections::HashMap;

trait BlockTrait {
    fn run(&self, inputs: HashMap<InputId, InputValue>) -> Output;
}