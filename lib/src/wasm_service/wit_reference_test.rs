//! The lib's hand-written canonical ABI against the official one: each fixture lambda, made a
//! component by wit-component and run by wasmtime, must answer exactly as `WasmService` does.

use wasmtime::component::{Component, Func, Linker, Val};
use wasmtime::{Engine, Store};
use wit_component::{ComponentEncoder, StringEncoding, embed_component_metadata};
use wit_parser::Resolve;

use super::{LambdaAnswer, WasmService};
use crate::lambda_input::LambdaInput;
use crate::{InputId, InputValueDto};

const WIT: &str = include_str!("../../wit/lambda.wit");
const DOUBLE_THE_SUM: &str = include_str!("../../tests/fixtures/double_the_sum.wat");
const COUNTER: &str = include_str!("../../tests/fixtures/counter.wat");
const FAIL_WITH_FIRST_ID: &str = include_str!("../../tests/fixtures/fail_with_first_id.wat");
/// Built by the editor's AssemblyScript kit (editor/lambda/assemblyscript/testSumLambda.ts).
const ASSEMBLYSCRIPT_SUM: &[u8] = include_bytes!("../../tests/fixtures/assemblyscript_sum.wasm");

/// One lambda as a component the official way, run by wasmtime.
struct OfficialLambda {
    store: Store<()>,
    calculate: Func,
}

impl OfficialLambda {
    /// `wasm` is a module as Wasm bytes or Wasm text.
    fn new(wasm: &[u8]) -> Self {
        let mut resolve = Resolve::default();
        let package = resolve.push_str("lambda.wit", WIT).expect("the WIT parses");
        let world = resolve.select_world(&[package], Some("lambda")).expect("the world exists");
        let mut module = wat::parse_bytes(wasm).expect("the fixture parses").into_owned();
        // `false`: the legacy export names (calculate, cabi_realloc, cabi_post_calculate)
        embed_component_metadata(&mut module, &resolve, world, StringEncoding::UTF8, false).expect("the WIT embeds");
        let component = ComponentEncoder::default()
            .module(&module)
            .expect("the module reads")
            .validate(true)
            .encode()
            .expect("the module implements the world");
        let engine = Engine::default();
        let component = Component::new(&engine, &component).expect("the component compiles");
        let mut store = Store::new(&engine, ());
        let instance = Linker::new(&engine).instantiate(&mut store, &component).expect("the component starts");
        let calculate = instance.get_func(&mut store, "calculate").expect("it exports calculate");
        Self { store, calculate }
    }

    fn call(&mut self, inputs: &[LambdaInput]) -> LambdaAnswer {
        let list = inputs.iter().map(|input| Val::Record(vec![
            ("id".to_string(), Val::String(input.id.to_string())),
            ("value".to_string(), value_of(&input.value)),
        ]));
        let mut results = [Val::Bool(false)];
        self.calculate.call(&mut self.store, &[Val::List(list.collect())], &mut results).expect("the call runs");
        let [result] = results;
        match result {
            Val::Result(Ok(Some(value))) => Ok(input_value_of(*value)),
            Val::Result(Err(Some(error))) => match *error {
                Val::String(reason) => Err(reason),
                other => panic!("an error that isn't a string: {other:?}"),
            },
            other => panic!("not a result: {other:?}"),
        }
    }
}

fn value_of(value: &InputValueDto) -> Val {
    match value {
        InputValueDto::NumberValue(number) => Val::Variant("number-value".to_string(), Some(Box::new(Val::Float64(*number)))),
    }
}

fn input_value_of(value: Val) -> InputValueDto {
    match value {
        Val::Variant(case, Some(payload)) if case == "number-value" => match *payload {
            Val::Float64(number) => InputValueDto::NumberValue(number),
            other => panic!("a number-value that isn't an f64: {other:?}"),
        },
        other => panic!("not an input-value: {other:?}"),
    }
}

fn input(id: &str, value: f64) -> LambdaInput {
    LambdaInput { id: InputId::new(id), value: InputValueDto::NumberValue(value) }
}

/// Inputs that exercise the layout: none, several, non-ASCII ids, an empty id, extreme numbers.
fn input_sets() -> Vec<Vec<LambdaInput>> {
    vec![
        vec![],
        vec![input("a", 1.5), input("b", 2.25)],
        vec![input("ä.x", 7.0), input("a", -1.0)],
        vec![input("", 0.5)],
        vec![input("big", f64::MAX), input("tiny", f64::MIN_POSITIVE)],
    ]
}

/// Both answers for each input set, calling each lambda in turn so globals advance alike.
fn answers_of(wasm: &[u8]) -> (Vec<LambdaAnswer>, Vec<LambdaAnswer>) {
    let ours = WasmService::new(wasm).expect("the module loads");
    let mut official = OfficialLambda::new(wasm);
    input_sets()
        .iter()
        .map(|inputs| (ours.run(inputs).expect("the call runs"), official.call(inputs)))
        .unzip()
}

#[test]
fn given_a_lambda_reading_every_value_when_both_abis_call_it_then_they_answer_alike() {
    // given
    let wasm = DOUBLE_THE_SUM.as_bytes();

    // when
    let (ours, official) = answers_of(wasm);

    // then
    assert_eq!(ours, official);
}

#[test]
fn given_a_lambda_failing_with_a_string_when_both_abis_call_it_then_they_answer_alike() {
    // given
    let wasm = FAIL_WITH_FIRST_ID.as_bytes();

    // when
    let (ours, official) = answers_of(wasm);

    // then
    assert_eq!(ours, official);
}

#[test]
fn given_a_lambda_keeping_a_global_when_both_abis_call_it_then_they_answer_alike() {
    // given
    let wasm = COUNTER.as_bytes();

    // when
    let (ours, official) = answers_of(wasm);

    // then
    assert_eq!(ours, official);
}

#[test]
fn given_a_lambda_built_by_the_assemblyscript_kit_when_both_abis_call_it_then_they_answer_alike() {
    // given
    let wasm = ASSEMBLYSCRIPT_SUM;

    // when
    let (ours, official) = answers_of(wasm);

    // then
    assert_eq!(ours, official);
}
