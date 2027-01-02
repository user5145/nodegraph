use crate::{InputId, InputValueDto};

/// One value a Wasm lambda gets, with the id it gets it by: an input of its block, or a variable the
/// block sees. The `input` record of the lambda WIT world (`wit/lambda.wit`).
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct LambdaInput {
    pub(crate) id: InputId,
    pub(crate) value: InputValueDto,
}
