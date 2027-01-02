use std::collections::HashMap;
use std::rc::Rc;

use base64::prelude::{BASE64_STANDARD, Engine as _};
use sha2::{Digest, Sha256};
use nodegraph::{
    AlgorithmDto, AlgorithmFacade, AlgorithmFacadeImpl, AlgorithmNodeDto, AlgorithmParamsDto, AxisDto, AxisId, BreakCondition, HostDynamicInput,
    BreakRuleDto, CandidateDto, CandidatesDto, CompareBy, HashSha256, HashStrategy, InputId, InputValueDto, Interpolation, JsonDto, JsonError, NodeKindDto, OutOfRangePolicy,
    OutputDto, PointDto, PointValue, RunOutcome, Step, ValidationStatus,
};

const MAX_LOOP_RUNS: u32 = 100;

fn id(name: &str) -> InputId {
    InputId::new(name)
}

fn node(name: &str, kind: NodeKindDto, input: &[&str]) -> AlgorithmNodeDto {
    AlgorithmNodeDto {
        name: id(name),
        kind,
        input: input.iter().map(|read| id(read)).collect(),
        ui_pos_x: 0.0,
        ui_pos_y: 0.0,
        min_width: 0.0,
        min_height: 0.0,
    }
}

fn constant(name: &str, value: f64) -> AlgorithmNodeDto {
    node(name, NodeKindDto::Constant { value, unit_label: String::new() }, &[])
}

fn sum(name: &str, input: &[&str]) -> AlgorithmNodeDto {
    node(name, NodeKindDto::Sum { unit_label: String::new() }, input)
}

fn multiply(name: &str, input: &[&str]) -> AlgorithmNodeDto {
    node(name, NodeKindDto::Multiply { unit_label: String::new() }, input)
}

fn divide(name: &str, input: &[&str]) -> AlgorithmNodeDto {
    node(name, NodeKindDto::Divide { unit_label: String::new() }, input)
}

fn threshold(name: &str, value: f64, input: &[&str]) -> AlgorithmNodeDto {
    node(name, NodeKindDto::Threshold { value, unit_label: String::new() }, input)
}

fn change_variable(name: &str, changes: &[(&str, &str)], passed_through: &str) -> AlgorithmNodeDto {
    let variables = changes.iter().map(|(variable, source)| (id(variable), id(source))).collect();
    node(name, NodeKindDto::ChangeVariable { variables }, &[passed_through])
}

fn output(name: &str, from: &str) -> OutputDto {
    OutputDto { name: id(name), from: id(from) }
}

fn params(variables: &[(&str, f64)]) -> AlgorithmParamsDto {
    AlgorithmParamsDto {
        variables: variables.iter().map(|(name, value)| (id(name), InputValueDto::NumberValue(*value))).collect(),
        host_dynamic_inputs: HashMap::new(),
        wasm_hashes: HashMap::new(),
        hash_strategy: HashStrategy::Off,
    }
}

fn run(nodes: Vec<AlgorithmNodeDto>, variables: &[(&str, f64)]) -> RunOutcome {
    AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).run(AlgorithmDto { nodes }, &params(variables), false)
}

fn validate(nodes: Vec<AlgorithmNodeDto>) -> ValidationStatus {
    AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).validate(AlgorithmDto { nodes })
}

fn value_of(outcome: &RunOutcome, name: &str) -> Option<f64> {
    match outcome {
        RunOutcome::Completed { values, .. } => values.get(&id(name)).map(|InputValueDto::NumberValue(value)| *value),
        _ => None,
    }
}

fn step_ids(outcome: &RunOutcome) -> Vec<String> {
    let steps = match outcome {
        RunOutcome::Completed { steps, .. } | RunOutcome::RuledOut { steps, .. } | RunOutcome::Stopped { steps, .. } => steps,
        RunOutcome::Rejected { .. } => return Vec::new(),
    };
    steps
        .iter()
        .map(|step| match step {
            Step::Value { id, .. } | Step::Search { id, .. } | Step::Repeat { id, .. } => id.to_string(),
        })
        .collect()
}

fn reason_of(status: &ValidationStatus) -> String {
    match status {
        ValidationStatus::Incorrect { reason } => reason.clone(),
        ValidationStatus::OK {} => String::new(),
    }
}

/// A variable change in the run's canvas: `after` is downstream of it, `before` isn't.
fn rate_change() -> Vec<AlgorithmNodeDto> {
    vec![
        constant("two", 2.0),
        constant("ten", 10.0),
        multiply("doubled", &["rate", "two"]),
        change_variable("bump", &[("rate", "ten")], "doubled"),
        multiply("after", &["bump", "rate"]),
        sum("before", &["rate"]),
    ]
}

#[test]
fn given_two_constants_when_their_sum_runs_then_it_completes_with_the_total() {
    // given
    let nodes = vec![constant("a", 2.0), constant("b", 3.0), sum("total", &["a", "b"])];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert_eq!(value_of(&outcome, "total"), Some(5.0));
}

#[test]
fn given_a_run_input_when_a_block_reads_it_then_it_gets_the_passed_value() {
    // given
    let nodes = vec![constant("two", 2.0), multiply("doubled", &["speed", "two"])];

    // when
    let outcome = run(nodes, &[("speed", 21.0)]);

    // then
    assert_eq!(value_of(&outcome, "doubled"), Some(42.0));
}

#[test]
fn given_a_threshold_when_it_runs_then_only_its_chosen_branch_runs() {
    // given
    let nodes = vec![
        constant("compared", 7.0),
        constant("safe", 1.0),
        constant("one", 1.0),
        constant("zero", 0.0),
        divide("boom", &["one", "zero"]),
        threshold("pick", 5.0, &["compared", "safe", "boom"]),
    ];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert_eq!(value_of(&outcome, "pick"), Some(1.0));
    assert!(!step_ids(&outcome).iter().any(|step| step == "boom" || step == "zero"));
}

#[test]
fn given_a_division_by_zero_when_it_runs_then_the_run_is_ruled_out() {
    // given
    let nodes = vec![constant("one", 1.0), constant("zero", 0.0), divide("quotient", &["one", "zero"])];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert!(matches!(&outcome, RunOutcome::RuledOut { reason, .. } if reason.contains("divides by zero")));
}

#[test]
fn given_a_block_reading_a_variable_nobody_passed_when_it_runs_then_the_run_stops_naming_it() {
    // given
    let nodes = vec![sum("needs", &["speed"])];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert!(matches!(&outcome, RunOutcome::Stopped { reason, .. } if reason.starts_with("speed:")));
}

#[test]
fn given_a_variable_change_when_it_runs_then_only_blocks_downstream_read_the_new_value() {
    // given
    let nodes = rate_change();

    // when
    let outcome = run(nodes, &[("rate", 2.0)]);

    // then
    assert_eq!(value_of(&outcome, "after"), Some(40.0));
    assert_eq!(value_of(&outcome, "before"), Some(2.0));
}

#[test]
fn given_pipes_carrying_different_copies_of_the_variables_when_validated_then_it_is_incorrect() {
    // given
    let mut nodes = rate_change();
    nodes.push(sum("mixed", &["after", "before"]));

    // when
    let status = validate(nodes);

    // then
    assert!(reason_of(&status).contains("mixed gets different variables"));
}

#[test]
fn given_a_constant_and_a_changed_pipe_when_validated_then_it_is_ok() {
    // given
    let mut nodes = rate_change();
    nodes.push(sum("fine", &["after", "ten"]));

    // when
    let status = validate(nodes);

    // then
    assert_eq!(status, ValidationStatus::OK {});
}

#[test]
fn given_pipes_that_loop_when_validated_then_it_is_incorrect() {
    // given
    let nodes = vec![sum("a", &["b"]), sum("b", &["a"])];

    // when
    let status = validate(nodes);

    // then
    assert!(reason_of(&status).contains("is in a loop"));
}

#[test]
fn given_two_blocks_reading_one_constant_when_validated_then_it_is_ok() {
    // given
    let nodes = vec![
        constant("shared", 4.0),
        constant("two", 2.0),
        multiply("product", &["shared", "two"]),
        divide("quotient", &["shared", "two"]),
        sum("total", &["product", "quotient"]),
    ];

    // when
    let status = validate(nodes);

    // then
    assert_eq!(status, ValidationStatus::OK {});
}

#[test]
fn given_a_threshold_with_two_inputs_when_run_then_it_is_rejected_before_running() {
    // given
    let nodes = vec![constant("a", 1.0), threshold("pick", 0.0, &["a", "a"])];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert!(matches!(&outcome, RunOutcome::Rejected { problems } if problems.iter().any(|p| p.contains("a threshold needs 3 inputs"))));
}

#[test]
fn given_two_blocks_with_one_name_and_an_invalid_name_when_validated_then_both_are_reported() {
    // given
    let duplicated = vec![constant("a", 1.0), constant("a", 2.0)];
    let invalid = vec![constant("1st", 1.0)];

    // when
    let duplicated_status = validate(duplicated);
    let invalid_status = validate(invalid);

    // then
    assert!(reason_of(&duplicated_status).contains("two blocks are named a"));
    assert!(reason_of(&invalid_status).contains("isn't a valid name"));
}

/// A repeat loop adding one to its variable `i` each run, stopping once `i` reaches `stop_at`.
fn counting_loop(stop_at: f64) -> AlgorithmNodeDto {
    let inside = vec![
        constant("one", 1.0),
        constant("limit", stop_at),
        sum("next", &["count.i", "one"]),
        change_variable("step", &[("count.i", "next")], "next"),
    ];
    let kind = NodeKindDto::RepeatLoop {
        variables: HashMap::from([(id("i"), InputValueDto::NumberValue(0.0))]),
        break_when: vec![BreakRuleDto { condition: BreakCondition::AtLeast, input_id: id("count.i"), compared_to: id("limit") }],
        nodes: inside,
        outputs: vec![output("total", "step")],
    };
    node("count", kind, &[])
}

#[test]
fn given_a_repeat_loop_when_it_runs_then_it_runs_until_a_stop_rule_holds() {
    // given
    let nodes = vec![counting_loop(3.0), sum("result", &["count.total"])];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert_eq!(value_of(&outcome, "result"), Some(3.0));
    let RunOutcome::Completed { steps, .. } = &outcome else { panic!("the run didn't complete: {outcome:?}") };
    let runs = steps.iter().find_map(|step| match step {
        Step::Repeat { runs, .. } => Some(runs.len()),
        _ => None,
    });
    assert_eq!(runs, Some(3));
}

#[test]
fn given_a_repeat_loop_whose_stop_rule_never_holds_when_it_runs_then_the_run_stops_at_the_loop_limit() {
    // given
    let nodes = vec![counting_loop(1_000.0), sum("result", &["count.total"])];

    // when
    let outcome = AlgorithmFacadeImpl::new(5).run(AlgorithmDto { nodes }, &params(&[]), false);

    // then
    assert!(matches!(&outcome, RunOutcome::Stopped { reason, .. } if reason.contains("ran 5 times")));
}

#[test]
fn given_listed_candidates_when_the_search_runs_then_the_best_possible_score_wins() {
    // given
    let candidate = |name: &str, source: &str| CandidateDto { id: name.to_string(), inputs: HashMap::from([(id("x"), id(source))]) };
    let search = NodeKindDto::SearchLoop {
        compare_by: CompareBy::HigherWins,
        best_output: id("score"),
        candidates: CandidatesDto::Listed { candidates: vec![candidate("low", "two"), candidate("high", "five"), candidate("none", "zero")] },
        nodes: vec![constant("ten", 10.0), divide("score", &["ten", "x"])],
        outputs: vec![output("picked", "score")],
    };
    let nodes = vec![
        constant("two", 2.0),
        constant("five", 5.0),
        constant("zero", 0.0),
        node("best", search, &[]),
        sum("result", &["best.picked"]),
        sum("which", &["best.winner"]),
    ];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert_eq!(value_of(&outcome, "result"), Some(5.0));
    assert_eq!(value_of(&outcome, "which"), Some(1.0));
}

#[test]
fn given_ranged_candidates_when_the_search_runs_then_the_winner_is_the_best_range_value() {
    // given: (candidate - 2)² is lowest at 2
    let search = NodeKindDto::SearchLoop {
        compare_by: CompareBy::LowerWins,
        best_output: id("score"),
        candidates: CandidatesDto::Ranged { start: id("zero"), end: id("four"), interval: id("one") },
        nodes: vec![
            constant("minus_four", -4.0),
            constant("plus_four", 4.0),
            multiply("square", &["candidate", "candidate"]),
            multiply("linear", &["candidate", "minus_four"]),
            sum("score", &["square", "linear", "plus_four"]),
        ],
        outputs: vec![output("lowest", "score")],
    };
    let nodes = vec![
        constant("zero", 0.0),
        constant("four", 4.0),
        constant("one", 1.0),
        node("peak", search, &[]),
        sum("at", &["peak.winner"]),
    ];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert_eq!(value_of(&outcome, "at"), Some(2.0));
    assert_eq!(value_of(&outcome, "peak.lowest"), Some(0.0));
}

fn table(policy: OutOfRangePolicy, clamp_max: Option<f64>) -> NodeKindDto {
    let axis = |name: &str, input_id: Option<&str>, clamp_max_value: Option<f64>| AxisDto {
        name_id: AxisId::new(name),
        input_id: input_id.map(id),
        clamp_max_value,
        clamp_min_value: None,
        unit_label: "m".to_string(),
    };
    let point = |x: f64, y: f64| PointDto {
        coord: vec![PointValue { value: x, axis_id: AxisId::new("x") }, PointValue { value: y, axis_id: AxisId::new("y") }],
    };
    NodeKindDto::Axes {
        axes: vec![axis("x", Some("reading"), clamp_max), axis("y", None, None)],
        output_axis: AxisId::new("y"),
        points: vec![point(0.0, 0.0), point(10.0, 100.0)],
        interpolation: Interpolation::Linear,
        out_of_range: policy,
    }
}

#[test]
fn given_a_linear_table_when_it_runs_then_it_interpolates_between_points() {
    // given
    let nodes = vec![constant("reading", 5.0), node("lookup", table(OutOfRangePolicy::Error, None), &[])];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert_eq!(value_of(&outcome, "lookup"), Some(50.0));
}

#[test]
fn given_an_input_above_its_axis_when_the_table_runs_then_the_policy_decides() {
    // given
    let clamped = vec![constant("reading", 20.0), node("lookup", table(OutOfRangePolicy::Clamp, Some(10.0)), &[])];
    let refused = vec![constant("reading", 20.0), node("lookup", table(OutOfRangePolicy::Error, Some(10.0)), &[])];

    // when
    let clamped_outcome = run(clamped, &[]);
    let refused_outcome = run(refused, &[]);

    // then
    assert_eq!(value_of(&clamped_outcome, "lookup"), Some(100.0));
    assert!(matches!(&refused_outcome, RunOutcome::RuledOut { reason, .. } if reason.contains("above max 10")));
}

#[test]
fn given_a_loop_reading_a_block_outside_it_when_validated_and_run_then_that_block_fits_any_copy() {
    // given: inside, `mixed` joins a pipe from the variable change with a block from outside
    let kind = NodeKindDto::RepeatLoop {
        variables: HashMap::from([(id("i"), InputValueDto::NumberValue(0.0))]),
        break_when: vec![BreakRuleDto { condition: BreakCondition::AtLeast, input_id: id("count.i"), compared_to: id("limit") }],
        nodes: vec![
            sum("next", &["count.i", "outside_one"]),
            change_variable("step", &[("count.i", "next")], "next"),
            sum("mixed", &["step", "outside_one"]),
        ],
        outputs: vec![output("total", "mixed")],
    };
    let nodes = vec![
        constant("outside_one", 1.0),
        constant("limit", 2.0),
        node("count", kind, &[]),
        sum("result", &["count.total"]),
    ];

    // when
    let status = validate(nodes.clone());
    let outcome = run(nodes, &[]);

    // then
    assert_eq!(status, ValidationStatus::OK {});
    assert_eq!(value_of(&outcome, "result"), Some(3.0));
}

#[test]
fn given_a_loop_changing_a_run_input_when_it_runs_then_the_change_stays_inside_the_loop() {
    // given
    let kind = NodeKindDto::RepeatLoop {
        variables: HashMap::from([(id("i"), InputValueDto::NumberValue(0.0))]),
        break_when: vec![BreakRuleDto { condition: BreakCondition::AtLeast, input_id: id("rate"), compared_to: id("hundred") }],
        nodes: vec![constant("hundred", 100.0), change_variable("raise", &[("rate", "hundred")], "hundred")],
        outputs: vec![output("seen", "raise")],
    };
    let nodes = vec![node("count", kind, &[]), sum("after", &["count.seen", "rate"])];

    // when
    let outcome = run(nodes, &[("rate", 2.0)]);

    // then: 100 from the loop's output, plus the rate as the run passed it
    assert_eq!(value_of(&outcome, "after"), Some(102.0));
}

/// Lambdas of the lambda WIT world (wit/lambda.wit), as Wasm text.
const DOUBLE_THE_SUM: &str = include_str!("fixtures/double_the_sum.wat");
const COUNTER: &str = include_str!("fixtures/counter.wat");
const FAIL_WITH_FIRST_ID: &str = include_str!("fixtures/fail_with_first_id.wat");

fn wasm_block(name: &str, wasm: &[u8], input: &[&str]) -> AlgorithmNodeDto {
    let kind = NodeKindDto::WasmDynamicBlock {
        expected_inputs: Vec::new(),
        calculate_wasm: wasm.to_vec(),
        calculate_source: String::new(),
        calculate_source_sha256: String::new(),
    };
    node(name, kind, input)
}

#[test]
fn given_a_doubling_wasm_block_when_it_runs_then_it_returns_twice_its_input() {
    // given
    let nodes = vec![constant("half", 21.0), wasm_block("double", DOUBLE_THE_SUM.as_bytes(), &["half"])];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert_eq!(value_of(&outcome, "double"), Some(42.0));
}

/// A repeat loop whose inner Wasm counter decides when it stops, next to a second Wasm block with
/// the same module.
fn counter_blocks() -> Vec<AlgorithmNodeDto> {
    let kind = NodeKindDto::RepeatLoop {
        variables: HashMap::new(),
        break_when: vec![BreakRuleDto { condition: BreakCondition::AtLeast, input_id: id("tick"), compared_to: id("three") }],
        nodes: vec![constant("three", 3.0), wasm_block("tick", COUNTER.as_bytes(), &[])],
        outputs: vec![output("ticks", "tick")],
    };
    vec![
        node("count", kind, &[]),
        sum("result", &["count.ticks"]),
        wasm_block("other", COUNTER.as_bytes(), &[]),
    ]
}

#[test]
fn given_a_wasm_counter_in_a_repeat_loop_when_it_runs_then_each_run_sees_the_global_the_last_one_left() {
    // given
    let nodes = counter_blocks();

    // when
    let outcome = run(nodes, &[]);

    // then: the loop stopped once the counter reached 3, while the other block counted only its own call
    assert_eq!(value_of(&outcome, "result"), Some(3.0));
    assert_eq!(value_of(&outcome, "other"), Some(1.0));
}

#[test]
fn given_a_wasm_counter_when_the_facade_runs_twice_then_each_run_starts_from_the_initial_global() {
    // given
    let facade = AlgorithmFacadeImpl::new(MAX_LOOP_RUNS);

    // when
    let first = facade.run(AlgorithmDto { nodes: counter_blocks() }, &params(&[]), false);
    let second = facade.run(AlgorithmDto { nodes: counter_blocks() }, &params(&[]), false);

    // then
    assert_eq!(value_of(&first, "result"), Some(3.0));
    assert_eq!(value_of(&second, "result"), Some(3.0));
}

#[test]
fn given_a_wasm_block_asking_for_imports_when_validated_then_it_is_incorrect() {
    // given
    let wasm = DOUBLE_THE_SUM.replacen("(module", r#"(module (import "env" "read_file" (func))"#, 1);
    let nodes = vec![wasm_block("sneaky", wasm.as_bytes(), &[])];

    // when
    let status = validate(nodes);

    // then
    assert!(reason_of(&status).starts_with("sneaky: its Wasm can't run"));
}

fn host_block(name: &str, input: &[&str]) -> AlgorithmNodeDto {
    mocked_host_block(name, DOUBLE_THE_SUM, input)
}

/// A host block whose mock is the lambda `mock_wat`.
fn mocked_host_block(name: &str, mock_wat: &str, input: &[&str]) -> AlgorithmNodeDto {
    let kind = NodeKindDto::HostDynamicBlock {
        expected_inputs: Vec::new(),
        mock_wasm: mock_wat.as_bytes().to_vec(),
        mock_source: String::new(),
        mock_source_sha256: String::new(),
    };
    node(name, kind, input)
}

/// Multiplies `base` by `rate`, whichever of the two is an input or a variable.
fn base_times_rate() -> HostDynamicInput {
    Rc::new(|values: HashMap<InputId, InputValueDto>| -> Result<InputValueDto, String> {
        let number = |name: &str| match values.get(&id(name)) {
            Some(InputValueDto::NumberValue(value)) => Ok(*value),
            None => Err(format!("no {name}")),
        };
        Ok(InputValueDto::NumberValue(number("base")? * number("rate")?))
    })
}

fn run_with_lambda(nodes: Vec<AlgorithmNodeDto>, variables: &[(&str, f64)], name: &str, lambda: HostDynamicInput) -> RunOutcome {
    let mut with_lambda = params(variables);
    with_lambda.host_dynamic_inputs.insert(id(name), lambda);
    AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).run(AlgorithmDto { nodes }, &with_lambda, false)
}

#[test]
fn given_a_host_block_when_it_runs_then_its_lambda_gets_its_inputs_and_the_variables() {
    // given
    let nodes = vec![constant("base", 10.0), host_block("lambda", &["base"])];

    // when
    let outcome = run_with_lambda(nodes, &[("rate", 3.0)], "lambda", base_times_rate());

    // then
    assert_eq!(value_of(&outcome, "lambda"), Some(30.0));
}

#[test]
fn given_an_input_named_like_a_variable_when_the_lambda_runs_then_the_input_wins() {
    // given
    let nodes = vec![constant("base", 10.0), host_block("lambda", &["base"])];

    // when
    let outcome = run_with_lambda(nodes, &[("base", 1.0), ("rate", 3.0)], "lambda", base_times_rate());

    // then
    assert_eq!(value_of(&outcome, "lambda"), Some(30.0));
}

#[test]
fn given_a_host_block_downstream_of_a_variable_change_when_it_runs_then_its_lambda_gets_the_changed_copy() {
    // given
    let nodes = vec![
        constant("base", 10.0),
        constant("five", 5.0),
        change_variable("bump", &[("rate", "five")], "base"),
        host_block("lambda", &["bump"]),
    ];
    let bump_as_base: HostDynamicInput = Rc::new(|mut values: HashMap<InputId, InputValueDto>| -> Result<InputValueDto, String> {
        let bump = values.remove(&id("bump")).ok_or("no bump")?;
        values.insert(id("base"), bump);
        base_times_rate()(values)
    });

    // when
    let outcome = run_with_lambda(nodes, &[("rate", 3.0)], "lambda", bump_as_base);

    // then
    assert_eq!(value_of(&outcome, "lambda"), Some(50.0));
}

#[test]
fn given_a_lambda_that_fails_when_it_runs_then_the_run_stops_with_its_reason() {
    // given
    let nodes = vec![host_block("lambda", &[])];
    let failing: HostDynamicInput = Rc::new(|_: HashMap<InputId, InputValueDto>| -> Result<InputValueDto, String> {
        Err("the weather service timed out".to_string())
    });

    // when
    let outcome = run_with_lambda(nodes, &[], "lambda", failing);

    // then
    assert!(matches!(&outcome, RunOutcome::Stopped { reason, .. } if reason == "lambda: its lambda failed: the weather service timed out"));
}

#[test]
fn given_a_host_block_without_its_lambda_when_run_then_it_is_rejected_before_running() {
    // given
    let nodes = vec![host_block("lambda", &[])];

    // when
    let outcome = run(nodes, &[]);

    // then
    assert!(matches!(&outcome, RunOutcome::Rejected { problems } if problems == &vec!["lambda: no lambda was passed for it".to_string()]));
}

#[test]
fn given_a_mocked_host_when_a_host_block_runs_or_is_validated_then_its_mock_wasm_stands_in() {
    // given
    let nodes = vec![constant("half", 21.0), host_block("lambda", &["half"])];

    // when
    let outcome = AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).run(AlgorithmDto { nodes: nodes.clone() }, &params(&[]), true);
    let status = validate(nodes);

    // then
    assert_eq!(value_of(&outcome, "lambda"), Some(42.0));
    assert_eq!(status, ValidationStatus::OK {});
}

fn run_mocked(nodes: Vec<AlgorithmNodeDto>, variables: &[(&str, f64)]) -> RunOutcome {
    AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).run(AlgorithmDto { nodes }, &params(variables), true)
}

#[test]
fn given_a_mocked_host_when_its_block_runs_then_the_mock_gets_the_variables_and_its_inputs() {
    // given: the mock doubles the sum of every value it gets
    let nodes = vec![constant("half", 21.0), host_block("lambda", &["half"])];

    // when
    let outcome = run_mocked(nodes, &[("rate", 3.0)]);

    // then: (21 + 3) × 2
    assert_eq!(value_of(&outcome, "lambda"), Some(48.0));
}

#[test]
fn given_an_input_named_like_a_variable_when_the_mock_runs_then_the_input_wins() {
    // given
    let nodes = vec![constant("half", 21.0), host_block("lambda", &["half"])];

    // when
    let outcome = run_mocked(nodes, &[("half", 100.0)]);

    // then: only the input's 21, doubled
    assert_eq!(value_of(&outcome, "lambda"), Some(42.0));
}

#[test]
fn given_a_mock_that_fails_when_it_runs_then_the_run_stops_with_its_reason() {
    // given: the mock fails with the id of the first value it gets
    let nodes = vec![constant("half", 21.0), mocked_host_block("lambda", FAIL_WITH_FIRST_ID, &["half"])];

    // when
    let outcome = run_mocked(nodes, &[]);

    // then
    assert!(matches!(&outcome, RunOutcome::Stopped { reason, .. } if reason == "lambda: its lambda failed: half"), "{outcome:?}");
}

#[test]
fn given_a_wasm_block_when_it_runs_then_it_gets_the_variables_and_its_inputs_like_a_lambda() {
    // given: its Wasm doubles the sum of every value it gets
    let nodes = vec![constant("half", 21.0), wasm_block("double", DOUBLE_THE_SUM.as_bytes(), &["half"])];

    // when
    let outcome = run(nodes, &[("rate", 3.0)]);

    // then: (21 + 3) × 2
    assert_eq!(value_of(&outcome, "double"), Some(48.0));
}

#[test]
fn given_an_input_named_like_a_variable_when_a_wasm_block_runs_then_the_input_wins() {
    // given
    let nodes = vec![constant("half", 21.0), wasm_block("double", DOUBLE_THE_SUM.as_bytes(), &["half"])];

    // when
    let outcome = run(nodes, &[("half", 100.0)]);

    // then: only the input's 21, doubled
    assert_eq!(value_of(&outcome, "double"), Some(42.0));
}

/// The JSON of `sum`, a Sum adding the run variables `a` and `b`, and `double`, a host block reading
/// it whose mock is `mock_wasm` in base64.
fn sum_and_host_block_json(mock_wasm: &str) -> JsonDto {
    JsonDto::new(format!(
        r#"{{
  "nodes": [
    {{ "name": "sum", "type": {{ "kind": "Sum", "unitLabel": "" }}, "input": ["a", "b"],
      "uiPosX": 0, "uiPosY": 0, "minWidth": 0, "minHeight": 0 }},
    {{ "name": "double", "type": {{ "kind": "HostDynamicBlock", "expectedInputs": [], "mockWasm": "{mock_wasm}",
      "mockSource": "", "mockSourceSha256": "" }},
      "input": ["sum"], "uiPosX": 0, "uiPosY": 0, "minWidth": 0, "minHeight": 0 }}
  ]
}}"#
    ))
}

/// Doubles the value it gets as `sum`.
fn double_the_sum() -> HostDynamicInput {
    Rc::new(|values: HashMap<InputId, InputValueDto>| -> Result<InputValueDto, String> {
        match values.get(&id("sum")) {
            Some(InputValueDto::NumberValue(sum)) => Ok(InputValueDto::NumberValue(sum * 2.0)),
            None => Err("no sum".to_string()),
        }
    })
}

fn unreadable_reason(status: Result<ValidationStatus, JsonError>) -> String {
    match status {
        Err(JsonError::Unreadable { reason }) => reason,
        Ok(status) => panic!("the JSON was read: {status:?}"),
    }
}

#[test]
fn given_the_json_of_a_sum_and_a_host_block_when_run_then_the_lambda_gets_the_sum() {
    // given
    let json = sum_and_host_block_json("");
    let mut with_lambda = params(&[("a", 2.0), ("b", 3.0)]);
    with_lambda.host_dynamic_inputs.insert(id("double"), double_the_sum());

    // when
    let outcome = AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).run_json(json, &with_lambda, false).expect("the JSON reads");

    // then
    assert_eq!(value_of(&outcome, "double"), Some(10.0));
}

#[test]
fn given_the_json_of_a_host_block_with_a_base64_mock_when_validated_then_it_is_ok() {
    // given
    let json = sum_and_host_block_json(&BASE64_STANDARD.encode(DOUBLE_THE_SUM));

    // when
    let status = AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).validate_json(json);

    // then
    assert_eq!(status, Ok(ValidationStatus::OK {}));
}

#[test]
fn given_the_json_of_a_wasm_block_when_run_then_it_runs_its_own_wasm_with_the_variables() {
    // given: a Wasm block doubling the sum of every value it gets, as the editor exports it
    let json = JsonDto::new(format!(
        r#"{{
  "nodes": [
    {{ "name": "half", "type": {{ "kind": "Constant", "value": 21, "unitLabel": "" }}, "input": [],
      "uiPosX": 0, "uiPosY": 0, "minWidth": 0, "minHeight": 0 }},
    {{ "name": "double", "type": {{ "kind": "WasmDynamicBlock", "expectedInputs": [],
        "calculateWasm": "{}", "calculateSource": "", "calculateSourceSha256": "" }},
      "input": ["half"], "uiPosX": 0, "uiPosY": 0, "minWidth": 0, "minHeight": 0 }}
  ]
}}"#,
        BASE64_STANDARD.encode(DOUBLE_THE_SUM)
    ));

    // when: never mocked, since it takes no lambda from the host
    let outcome = AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).run_json(json, &params(&[("rate", 3.0)]), false).expect("the JSON reads");

    // then: (21 + 3) × 2
    assert_eq!(value_of(&outcome, "double"), Some(48.0));
}

#[test]
fn given_json_missing_a_field_when_validated_then_the_error_names_the_field() {
    // given
    let json = JsonDto::new(sum_and_host_block_json("").replacen(r#""uiPosX": 0, "#, "", 1));

    // when
    let status = AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).validate_json(json);

    // then
    let reason = unreadable_reason(status);
    assert!(reason.contains("missing field `uiPosX`"), "{reason}");
}

#[test]
fn given_text_that_isnt_json_when_validated_then_it_is_unreadable() {
    // given
    let json = JsonDto::new("not a definition");

    // when
    let status = AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).validate_json(json);

    // then
    assert!(unreadable_reason(status).starts_with("the definition isn't JSON of the library's format"));
}

#[test]
fn given_json_quoting_a_control_character_when_validated_then_the_error_replaces_it() {
    // given: a kind nobody knows, whose name carries a BEL (written \u0007 in the JSON)
    let json = JsonDto::new(sum_and_host_block_json("").replacen(r#""kind": "Sum""#, r#""kind": "Sum\u0007""#, 1));

    // when
    let status = AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).validate_json(json);

    // then
    let reason = unreadable_reason(status);
    assert!(reason.contains("unknown variant"), "{reason}");
    assert!(!reason.contains('\u{7}'));
}

/// 32 bytes from 64 hex digits.
fn hex(text: &str) -> [u8; 32] {
    let bytes: Vec<u8> = (0..text.len()).step_by(2).map(|i| u8::from_str_radix(&text[i..i + 2], 16).expect("hex digits")).collect();
    bytes.try_into().expect("32 bytes")
}

fn sha256_of(bytes: &[u8]) -> HashSha256 {
    HashSha256::new(Sha256::digest(bytes)[..].try_into().expect("a SHA-256 is 32 bytes"))
}

fn rejected_problems(outcome: &RunOutcome) -> Vec<String> {
    match outcome {
        RunOutcome::Rejected { problems } => problems.clone(),
        _ => Vec::new(),
    }
}

fn run_checked(nodes: Vec<AlgorithmNodeDto>, wasm_hashes: &[(&str, HashSha256)], hash_strategy: HashStrategy) -> RunOutcome {
    let mut checked = params(&[]);
    checked.wasm_hashes = wasm_hashes.iter().map(|(block, hash)| (id(block), *hash)).collect();
    checked.hash_strategy = hash_strategy;
    AlgorithmFacadeImpl::new(MAX_LOOP_RUNS).run(AlgorithmDto { nodes }, &checked, false)
}

#[test]
fn given_the_sha256_of_abc_when_values_are_checked_then_only_abc_is_valid() {
    // given: FIPS 180-2's example, SHA-256("abc")
    let hash = HashSha256::new(hex("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"));

    // when
    let checked = [hash.valid(b"abc"), hash.valid(b"abd"), hash.valid(b"")];

    // then
    assert_eq!(checked, [true, false, false]);
}

#[test]
fn given_a_wasm_block_matching_its_hash_when_run_with_crash_then_it_runs() {
    // given
    let nodes = vec![constant("half", 21.0), wasm_block("double", DOUBLE_THE_SUM.as_bytes(), &["half"])];

    // when
    let outcome = run_checked(nodes, &[("double", sha256_of(DOUBLE_THE_SUM.as_bytes()))], HashStrategy::Crash);

    // then
    assert_eq!(value_of(&outcome, "double"), Some(42.0));
}

#[test]
fn given_a_wasm_block_not_matching_its_hash_when_run_with_crash_then_the_whole_run_is_rejected() {
    // given
    let nodes = vec![constant("half", 21.0), wasm_block("double", DOUBLE_THE_SUM.as_bytes(), &["half"])];

    // when
    let outcome = run_checked(nodes, &[("double", sha256_of(b"another module"))], HashStrategy::Crash);

    // then
    assert_eq!(rejected_problems(&outcome), vec!["double: its Wasm doesn't match the SHA-256 passed for it".to_string()]);
}

#[test]
fn given_a_wasm_block_without_a_hash_when_run_with_crash_then_the_whole_run_is_rejected() {
    // given
    let nodes = vec![constant("half", 21.0), wasm_block("double", DOUBLE_THE_SUM.as_bytes(), &["half"])];

    // when
    let outcome = run_checked(nodes, &[], HashStrategy::Crash);

    // then
    assert_eq!(rejected_problems(&outcome), vec!["double: no SHA-256 was passed for its Wasm".to_string()]);
}

#[test]
fn given_a_wasm_block_not_matching_its_hash_when_run_with_hashes_off_then_it_runs_unchecked() {
    // given
    let nodes = vec![constant("half", 21.0), wasm_block("double", DOUBLE_THE_SUM.as_bytes(), &["half"])];

    // when
    let outcome = run_checked(nodes, &[("double", sha256_of(b"another module"))], HashStrategy::Off);

    // then
    assert_eq!(value_of(&outcome, "double"), Some(42.0));
}

#[test]
fn given_a_wasm_block_inside_a_loop_not_matching_its_hash_when_run_with_crash_then_the_whole_run_is_rejected() {
    // given: `tick` inside the loop and `other` outside it run the same counter module
    let counter = sha256_of(COUNTER.as_bytes());

    // when
    let outcome = run_checked(counter_blocks(), &[("other", counter), ("tick", sha256_of(b"another module"))], HashStrategy::Crash);

    // then
    assert_eq!(rejected_problems(&outcome), vec!["tick: its Wasm doesn't match the SHA-256 passed for it".to_string()]);
}

#[test]
fn given_a_host_block_when_run_with_crash_then_its_mock_is_checked_only_when_the_host_is_mocked() {
    // given: no hash is passed for the host block's mock
    let nodes = vec![constant("half", 21.0), host_block("lambda", &["half"])];
    let mut checked = params(&[]);
    checked.hash_strategy = HashStrategy::Crash;
    checked.host_dynamic_inputs.insert(id("lambda"), double_the_half());
    let facade = AlgorithmFacadeImpl::new(MAX_LOOP_RUNS);

    // when
    let mocked = facade.run(AlgorithmDto { nodes: nodes.clone() }, &checked, true);
    let with_lambda = facade.run(AlgorithmDto { nodes }, &checked, false);

    // then
    assert_eq!(rejected_problems(&mocked), vec!["lambda: no SHA-256 was passed for its Wasm".to_string()]);
    assert_eq!(value_of(&with_lambda, "lambda"), Some(42.0));
}

/// Doubles the value it gets as `half`.
fn double_the_half() -> HostDynamicInput {
    Rc::new(|values: HashMap<InputId, InputValueDto>| -> Result<InputValueDto, String> {
        match values.get(&id("half")) {
            Some(InputValueDto::NumberValue(half)) => Ok(InputValueDto::NumberValue(half * 2.0)),
            None => Err("no half".to_string()),
        }
    })
}
