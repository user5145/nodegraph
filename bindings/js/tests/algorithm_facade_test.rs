//! Specs of the JavaScript API: definitions, params and lambdas written as a JavaScript caller
//! writes them. Run with `cargo test -p nodegraph-js --target wasm32-unknown-unknown`.
#![cfg(target_arch = "wasm32")]

use js_sys::{Array, Map, Object, Reflect};
use nodegraph_js::AlgorithmFacade;
use tsify::Ts;
use wasm_bindgen::{JsCast, JsError, JsValue};
use wasm_bindgen_test::wasm_bindgen_test;

const MAX_LOOP_RUNS: f64 = 100.0;

/// Doubles its one input.
const DOUBLE_WAT: &str = r#"(module (func (export "calculate") (param f64) (result f64) local.get 0 f64.const 2 f64.mul))"#;

/// A JavaScript value from an expression. eval only ever sees these tests' own literals: it is the
/// plain way to write the functions and Uint8Arrays a caller passes, which JSON can't express.
fn js(expression: &str) -> JsValue {
    js_sys::eval(&format!("({expression})")).expect("the test's JavaScript is valid")
}

/// The value at `path` inside `value`, one property per key.
fn at(value: &JsValue, path: &[&str]) -> JsValue {
    path.iter().fold(value.clone(), |inside, key| {
        Reflect::get(&inside, &JsValue::from_str(key)).expect("the property can be read")
    })
}

fn number_at(value: &JsValue, path: &[&str]) -> Option<f64> {
    at(value, path).as_f64()
}

fn string_at(value: &JsValue, path: &[&str]) -> String {
    at(value, path).as_string().unwrap_or_default()
}

fn message_of(error: JsError) -> String {
    JsValue::from(error).unchecked_into::<js_sys::Error>().message().into()
}

fn node(name: &str, kind: &str, input: &[&str]) -> String {
    format!("{{ name: '{name}', type: {kind}, input: {input:?}, uiPosX: 0, uiPosY: 0, minWidth: 0, minHeight: 0 }}")
}

fn constant(name: &str, value: f64) -> String {
    node(name, &format!("{{ kind: 'Constant', value: {value}, unitLabel: '' }}"), &[])
}

fn sum(name: &str, input: &[&str]) -> String {
    node(name, "{ kind: 'Sum', unitLabel: '' }", input)
}

fn wasm_block(name: &str, input: &[&str]) -> String {
    let kind = format!("{{ kind: 'WasmDynamicBlock', expectedInputs: [], calculateWasm: new TextEncoder().encode('{DOUBLE_WAT}'), wasmHash: '' }}");
    node(name, &kind, input)
}

fn host_block(name: &str, input: &[&str]) -> String {
    let kind = format!("{{ kind: 'HostDynamicBlock', expectedInputs: [], mockWasm: new TextEncoder().encode('{DOUBLE_WAT}'), mockWasmHash: '' }}");
    node(name, &kind, input)
}

/// A repeat loop adding one to its variable `i` each run, stopping once `i` reaches `stop_at`.
fn counting_loop(stop_at: f64) -> String {
    let inside = [
        constant("one", 1.0),
        constant("limit", stop_at),
        sum("next", &["count.i", "one"]),
        node("step", "{ kind: 'ChangeVariable', variables: { 'count.i': 'next' } }", &["next"]),
    ];
    let kind = format!(
        "{{ kind: 'RepeatLoop', variables: {{ i: {{ kind: 'NumberValue', number: 0 }} }}, \
         breakWhen: [{{ condition: 'AtLeast', inputId: 'count.i', comparedTo: 'limit' }}], \
         nodes: [{}], outputs: [{{ name: 'total', from: 'step' }}] }}",
        inside.join(", ")
    );
    node("count", &kind, &[])
}

fn definition(nodes: &[String]) -> JsValue {
    js(&format!("{{ nodes: [{}] }}", nodes.join(", ")))
}

fn params(variables: &str, host_dynamic_inputs: &str) -> JsValue {
    js(&format!("{{ variables: {variables}, hostDynamicInputs: {host_dynamic_inputs} }}"))
}

fn facade() -> AlgorithmFacade {
    AlgorithmFacade::new(MAX_LOOP_RUNS).expect("the loop limit is valid")
}

fn run(definition: JsValue, params: JsValue) -> JsValue {
    let outcome = facade().run(Ts::new_unchecked(definition), Ts::new_unchecked(params), false);
    outcome.expect("the definition and params are well-shaped").into()
}

#[wasm_bindgen_test]
fn given_two_constants_and_their_sum_as_plain_objects_when_run_then_it_completes_with_the_total() {
    // given
    let nodes = [constant("a", 2.0), constant("b", 3.0), sum("total", &["a", "b"])];

    // when
    let outcome = run(definition(&nodes), params("{}", "{}"));

    // then
    assert_eq!(string_at(&outcome, &["kind"]), "Completed");
    assert_eq!(number_at(&outcome, &["values", "total", "number"]), Some(5.0));
}

#[wasm_bindgen_test]
fn given_a_host_block_when_it_runs_then_its_javascript_lambda_gets_its_inputs_and_the_variables() {
    // given
    let nodes = [constant("base", 10.0), host_block("lambda", &["base"])];
    let lambda = "{ lambda: (inputs) => ({ kind: 'NumberValue', number: inputs.base.number * inputs.rate.number }) }";

    // when
    let outcome = run(definition(&nodes), params("{ rate: { kind: 'NumberValue', number: 3 } }", lambda));

    // then
    assert_eq!(number_at(&outcome, &["values", "lambda", "number"]), Some(30.0));
}

#[wasm_bindgen_test]
fn given_a_javascript_lambda_that_throws_when_it_runs_then_the_run_stops_with_the_errors_message() {
    // given
    let nodes = [host_block("lambda", &[])];
    let lambda = "{ lambda: () => { throw new Error('the weather service timed out') } }";

    // when
    let outcome = run(definition(&nodes), params("{}", lambda));

    // then
    assert_eq!(string_at(&outcome, &["kind"]), "Stopped");
    assert_eq!(string_at(&outcome, &["reason"]), "lambda: its lambda failed: the weather service timed out");
}

#[wasm_bindgen_test]
fn given_a_javascript_lambda_returning_a_bare_number_when_it_runs_then_the_run_stops_naming_the_expected_shape() {
    // given
    let nodes = [host_block("lambda", &[])];

    // when
    let outcome = run(definition(&nodes), params("{}", "{ lambda: () => 30 }"));

    // then
    assert_eq!(string_at(&outcome, &["kind"]), "Stopped");
    assert!(string_at(&outcome, &["reason"]).starts_with("lambda: its lambda failed: it didn't return an InputValueDto"));
}

#[wasm_bindgen_test]
fn given_a_wasm_block_passed_as_a_uint8array_when_it_runs_then_its_calculate_gives_the_value() {
    // given
    let nodes = [constant("half", 21.0), wasm_block("double", &["half"])];

    // when
    let outcome = run(definition(&nodes), params("{}", "{}"));

    // then
    assert_eq!(number_at(&outcome, &["values", "double", "number"]), Some(42.0));
}

#[wasm_bindgen_test]
fn given_a_repeat_loop_when_it_runs_then_each_runs_variables_come_back_as_a_plain_object() {
    // given
    let nodes = [counting_loop(3.0), sum("result", &["count.total"])];

    // when
    let outcome = run(definition(&nodes), params("{}", "{}"));

    // then
    assert_eq!(number_at(&outcome, &["values", "result", "number"]), Some(3.0));
    let steps: Array = at(&outcome, &["steps"]).unchecked_into();
    let repeat = steps.iter().find(|step| string_at(step, &["kind"]) == "Repeat").expect("the loop left a repeat step");
    let last_variables = at(&repeat, &["runs", "2", "variables"]);
    assert!(!last_variables.is_instance_of::<Map>());
    let names = Object::keys(last_variables.unchecked_ref::<Object>());
    let only_name = names.get(0).as_string().expect("the loop has a variable");
    assert_eq!(names.length(), 1);
    assert_eq!(number_at(&last_variables, &[&only_name, "number"]), Some(3.0));
}

#[wasm_bindgen_test]
fn given_a_valid_definition_when_validated_then_it_is_ok() {
    // given
    let nodes = [constant("a", 2.0), sum("total", &["a"])];

    // when
    let status: JsValue = facade().validate(Ts::new_unchecked(definition(&nodes))).expect("the definition is well-shaped").into();

    // then
    assert_eq!(string_at(&status, &["kind"]), "OK");
}

#[wasm_bindgen_test]
fn given_a_definition_missing_a_field_when_validated_then_it_throws_naming_the_field() {
    // given
    let without_position = js("{ nodes: [{ name: 'a', type: { kind: 'Constant', value: 1, unitLabel: '' }, input: [], uiPosY: 0, minWidth: 0, minHeight: 0 }] }");

    // when
    let error = facade().validate(Ts::new_unchecked(without_position)).expect_err("the definition is missing uiPosX");

    // then
    assert!(message_of(error).contains("uiPosX"));
}

#[wasm_bindgen_test]
fn given_a_lambda_that_isnt_a_function_when_run_then_it_throws_naming_the_params() {
    // given
    let nodes = [host_block("lambda", &[])];

    // when
    let outcome = facade().run(Ts::new_unchecked(definition(&nodes)), Ts::new_unchecked(params("{}", "{ lambda: 30 }")), false);

    // then
    assert!(message_of(outcome.expect_err("30 isn't a function")).contains("AlgorithmParamsDto"));
}

#[wasm_bindgen_test]
fn given_a_loop_limit_that_isnt_a_whole_u32_when_the_facade_is_made_then_it_throws_instead_of_wrapping() {
    // given
    let limits = [-1.0, 1.5, f64::NAN, 4_294_967_296.0];

    // when
    let errors = limits.map(|limit| AlgorithmFacade::new(limit).err().map(message_of));

    // then
    for (limit, error) in limits.iter().zip(errors) {
        let message = error.unwrap_or_else(|| panic!("{limit} was accepted"));
        assert!(message.starts_with("maxLoopRuns must be a whole number from 0 to 4294967295"), "{message}");
    }
}
