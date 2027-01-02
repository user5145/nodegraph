use std::collections::{HashMap, HashSet};

use crate::{AlgorithmDto, AlgorithmNodeDto, BreakRuleDto, CandidatesDto, HashSha256, HostDynamicInput, InputId, NodeKindDto, OutputDto};
use crate::vo::{HashStrategy, ValidationStatus};
use super::algorithm_agg_root_impl::AlgorithmAggRootImpl;
use super::canvas::Canvas;
use super::domain_trait::AlgorithmAggRoot;
use super::node::{
    AlgorithmNode, AxesBlock, ChangeVariable, ConstantBlock, DivideBlock, HostDynamicBlock, MultiplyBlock, NodeKind,
    RepeatLoop, SearchLoop, SumBlock, ThresholdBlock, WasmDynamicBlock,
};
use super::hash_service::HashService;
use super::host_lambdas::HostLambdas;
use super::outer_canvases::OuterCanvases;
use super::problems::Problems;
use super::variables_version::VariablesVersion;
use super::wasm_hashes::WasmHashes;

/// Turns a definition into an aggregate. A definition never becomes one when two nodes of a canvas
/// share a name, when its pipes loop, when its Wasm doesn't load or doesn't match the hash it must,
/// or when a node's pipes, or a repeat loop's outputs and stop rules, carry different copies of the
/// variables. Each Wasm block
/// gets its own instance, so an aggregate (one run) keeps its Wasm globals from call to call.
pub struct AlgorithmAggRootFactory {
    max_loop_runs: u32,
    hash_service: HashService,
}

impl AlgorithmAggRootFactory {
    pub(crate) fn new(max_loop_runs: u32) -> Self {
        Self { max_loop_runs, hash_service: HashService }
    }

    /// Builds each canvas's nodes in `build_order`, so a node's `variables_version` is known before
    /// the nodes it feeds. Every host block keeps its own handle to the lambda of its name from
    /// `host_dynamic_inputs`, and a missing one refuses the definition; `mock_host` runs their mock
    /// Wasm instead, so the browser can run definitions that use them. With `HashStrategy::Crash`, each
    /// Wasm module built must match its block's SHA-256 in `wasm_hashes`.
    pub fn create(
        &self,
        algorithm: AlgorithmDto,
        host_dynamic_inputs: &HashMap<InputId, HostDynamicInput>,
        mock_host: bool,
        wasm_hashes: &HashMap<InputId, HashSha256>,
        hash_strategy: HashStrategy,
    ) -> Result<Box<dyn AlgorithmAggRoot>, ValidationStatus> {
        let host = if mock_host { HostLambdas::Mocked } else { HostLambdas::Passed(host_dynamic_inputs) };
        let hashes = match hash_strategy {
            HashStrategy::Off => WasmHashes::Off,
            HashStrategy::Crash => WasmHashes::Crash(wasm_hashes),
        };
        let canvas = self
            .canvas_of(&algorithm.nodes, &VariablesVersion::Initial, None, host, hashes)
            .map_err(|problems| problems.to_validation_status())?;
        Ok(Box::new(AlgorithmAggRootImpl::new(canvas, self.max_loop_runs)))
    }

    /// One canvas: the top level, or a loop's inside, whose nodes start from `start` and see the
    /// canvases around through `outer`.
    fn canvas_of(
        &self,
        nodes: &[AlgorithmNodeDto],
        start: &VariablesVersion,
        outer: Option<&OuterCanvases<'_>>,
        host: HostLambdas<'_>,
        hashes: WasmHashes<'_>,
    ) -> Result<Canvas, Problems> {
        let by_name: HashMap<&InputId, &AlgorithmNodeDto> = nodes.iter().map(|node| (&node.name, node)).collect();
        if by_name.len() < nodes.len() {
            return Err(self.duplicate_names(nodes));
        }
        let mut built: HashMap<InputId, AlgorithmNode> = HashMap::new();
        for name in self.build_order(nodes, &by_name)? {
            let Some(dto) = by_name.get(&name) else { continue };
            let reads = self.upstream_of(dto);
            let upstream: Vec<&AlgorithmNode> = reads.iter().filter_map(|id| built.get(&id.node_name())).collect();
            // A variable change copies all the variables, and host and Wasm blocks hand them all to
            // their lambda, so they read them even when they read none by name.
            let reads_variable = matches!(
                dto.kind,
                NodeKindDto::ChangeVariable { .. } | NodeKindDto::HostDynamicBlock { .. } | NodeKindDto::WasmDynamicBlock { .. }
            )
                || reads.iter().any(|id| !by_name.contains_key(&id.node_name()) && !outer.is_some_and(|outer| outer.provides(id)));
            let variables_version = self.variables_version(name.as_str(), &upstream, reads_variable, start)?;
            let node = self.node_of(dto, reads, variables_version, &by_name, outer, host, hashes)?;
            built.insert(name, node);
        }
        Ok(Canvas::new(nodes.iter().filter_map(|dto| built.remove(&dto.name)).collect()))
    }

    /// One canvas's node names, each after the nodes upstream of it. Refuses pipes that loop.
    fn build_order(
        &self,
        nodes: &[AlgorithmNodeDto],
        by_name: &HashMap<&InputId, &AlgorithmNodeDto>,
    ) -> Result<Vec<InputId>, Problems> {
        let mut in_progress = HashSet::new();
        let mut done = HashSet::new();
        let mut order = Vec::new();
        for node in nodes {
            self.visit(node, by_name, &mut in_progress, &mut done, &mut order)?;
        }
        Ok(order)
    }

    /// Puts `node` in `order` after everything upstream of it. `in_progress` holds the nodes whose
    /// upstream is still being walked: meeting one of them again means the pipes lead back to it.
    /// `done` holds the nodes already in `order`, so a node read by several others is walked once.
    fn visit(
        &self,
        node: &AlgorithmNodeDto,
        by_name: &HashMap<&InputId, &AlgorithmNodeDto>,
        in_progress: &mut HashSet<InputId>,
        done: &mut HashSet<InputId>,
        order: &mut Vec<InputId>,
    ) -> Result<(), Problems> {
        if done.contains(&node.name) {
            return Ok(());
        }
        if !in_progress.insert(node.name.clone()) {
            return Err(Problems::new(vec![format!("{} is in a loop: its pipes lead back to it", node.name)]));
        }
        for upstream in self.upstream_of(node) {
            // An id naming no node of this canvas is a variable, a run input or, inside a loop, a
            // value of the canvas around it: nothing to walk.
            if let Some(upstream_node) = by_name.get(&upstream.node_name()) {
                self.visit(upstream_node, by_name, in_progress, done, order)?;
            }
        }
        in_progress.remove(&node.name);
        done.insert(node.name.clone());
        order.push(node.name.clone());
        Ok(())
    }

    /// The ids `node` reads through pipes: its `input`, a table's input axes' `input_id`, a
    /// variable change's `variables` values, and for a loop every id outside it that it reads.
    /// `<loop>.<output>` reads the loop.
    fn upstream_of(&self, node: &AlgorithmNodeDto) -> Vec<InputId> {
        match &node.kind {
            NodeKindDto::Axes { axes, output_axis, .. } => {
                axes.iter().filter(|axis| axis.name_id != *output_axis).filter_map(|axis| axis.input_id.clone()).collect()
            }
            NodeKindDto::ChangeVariable { variables } => node.input.iter().chain(variables.values()).cloned().collect(),
            NodeKindDto::SearchLoop { best_output, candidates, nodes, outputs, .. } => {
                let read_inside = [best_output].into_iter().chain(outputs.iter().map(|output| &output.from));
                let read_around: Vec<&InputId> = match candidates {
                    CandidatesDto::Listed { candidates } => candidates.iter().flat_map(|candidate| candidate.inputs.values()).collect(),
                    CandidatesDto::Ranged { start, end, interval } => vec![start, end, interval],
                };
                let inside = self.outer_reads_of(&node.name, nodes, read_inside.cloned().collect(), &self.provided_by(candidates));
                self.without_repeats(read_around.into_iter().cloned().chain(inside).collect())
            }
            NodeKindDto::RepeatLoop { break_when, nodes, outputs, .. } => {
                let read_inside = outputs
                    .iter()
                    .map(|output| output.from.clone())
                    .chain(break_when.iter().flat_map(|rule| [rule.input_id.clone(), rule.compared_to.clone()]))
                    .collect();
                self.outer_reads_of(&node.name, nodes, read_inside, &HashSet::new())
            }
            _ => node.input.clone(),
        }
    }

    /// The ids read inside a loop that come from outside it: not its own nodes, not what it
    /// provides, and not `<loop>.<variable>`.
    fn outer_reads_of(
        &self,
        loop_name: &InputId,
        nodes: &[AlgorithmNodeDto],
        read_by_fields: Vec<InputId>,
        provided: &HashSet<InputId>,
    ) -> Vec<InputId> {
        let inside: HashSet<&InputId> = nodes.iter().map(|node| &node.name).collect();
        let reads = nodes
            .iter()
            .flat_map(|node| self.upstream_of(node))
            .chain(read_by_fields)
            .filter(|id| {
                let node = id.node_name();
                !inside.contains(&node) && node != *loop_name && !provided.contains(id)
            })
            .collect();
        self.without_repeats(reads)
    }

    fn without_repeats(&self, ids: Vec<InputId>) -> Vec<InputId> {
        let mut seen = HashSet::new();
        ids.into_iter().filter(|id| seen.insert(id.clone())).collect()
    }

    /// `candidate`, plus every listed candidate's slots.
    fn provided_by(&self, candidates: &CandidatesDto) -> HashSet<InputId> {
        let mut provided = HashSet::from([InputId::new(SearchLoop::CANDIDATE)]);
        if let CandidatesDto::Listed { candidates } = candidates {
            provided.extend(candidates.iter().flat_map(|candidate| candidate.inputs.keys().cloned()));
        }
        provided
    }

    /// The copy `label` reads: the one copy its `upstream` nodes' pipes carry, skipping `Any`. When
    /// none carries one, `canvas_start` if it reads a variable (`Initial`, or inside a loop that
    /// loop's `LoopRunStart`), else `Any`. Pipes carrying different copies are refused.
    fn variables_version(
        &self,
        label: &str,
        upstream: &[&AlgorithmNode],
        reads_variable: bool,
        canvas_start: &VariablesVersion,
    ) -> Result<VariablesVersion, Problems> {
        let mut carried: Option<VariablesVersion> = None;
        for node in upstream {
            let version = node.output_variables_version();
            match &carried {
                _ if version == VariablesVersion::Any => {}
                None => carried = Some(version),
                Some(first) if *first == version => {}
                Some(first) => {
                    return Err(Problems::new(vec![format!(
                        "{label} gets different variables through its pipes: {} and {}",
                        first.description(),
                        version.description()
                    )]));
                }
            }
        }
        let fallback = if reads_variable { canvas_start.clone() } else { VariablesVersion::Any };
        Ok(carried.unwrap_or(fallback))
    }

    // The node's own context, plus what the host passed for building blocks: lambdas and hashes.
    #[allow(clippy::too_many_arguments)]
    fn node_of(
        &self,
        dto: &AlgorithmNodeDto,
        reads: Vec<InputId>,
        variables_version: VariablesVersion,
        by_name: &HashMap<&InputId, &AlgorithmNodeDto>,
        outer: Option<&OuterCanvases<'_>>,
        host: HostLambdas<'_>,
        hashes: WasmHashes<'_>,
    ) -> Result<AlgorithmNode, Problems> {
        let input = match &dto.kind {
            NodeKindDto::Axes { .. } | NodeKindDto::SearchLoop { .. } | NodeKindDto::RepeatLoop { .. } => reads,
            _ => dto.input.clone(),
        };
        let kind = match &dto.kind {
            NodeKindDto::Axes { axes, output_axis, points, interpolation, out_of_range } => NodeKind::Block(Box::new(
                AxesBlock::new(axes.clone(), output_axis.clone(), points.clone(), *interpolation, *out_of_range),
            )),
            NodeKindDto::Threshold { value, .. } => NodeKind::Threshold(ThresholdBlock::new(*value)),
            NodeKindDto::Constant { value, .. } => NodeKind::Block(Box::new(ConstantBlock::new(*value))),
            NodeKindDto::Sum { .. } => NodeKind::Block(Box::new(SumBlock)),
            NodeKindDto::Multiply { .. } => NodeKind::Block(Box::new(MultiplyBlock)),
            NodeKindDto::Divide { .. } => NodeKind::Block(Box::new(DivideBlock)),
            NodeKindDto::WasmDynamicBlock { calculate_wasm, .. } => {
                self.hash_service.verify(&dto.name, calculate_wasm, hashes)?;
                let block = WasmDynamicBlock::new(calculate_wasm)
                    .map_err(|reason| Problems::new(vec![format!("{}: {reason}", dto.name)]))?;
                NodeKind::Block(Box::new(block))
            }
            NodeKindDto::HostDynamicBlock { mock_wasm, .. } => match host {
                HostLambdas::Mocked => {
                    self.hash_service.verify(&dto.name, mock_wasm, hashes)?;
                    let block = WasmDynamicBlock::new(mock_wasm)
                        .map_err(|reason| Problems::new(vec![format!("{}: {reason}", dto.name)]))?;
                    NodeKind::Block(Box::new(block))
                }
                HostLambdas::Passed(lambdas) => {
                    let lambda = lambdas
                        .get(&dto.name)
                        .cloned()
                        .ok_or_else(|| Problems::new(vec![format!("{}: no lambda was passed for it", dto.name)]))?;
                    NodeKind::Block(Box::new(HostDynamicBlock::new(lambda)))
                }
            },
            NodeKindDto::ChangeVariable { variables } => NodeKind::ChangeVariable(ChangeVariable { variables: variables.clone() }),
            NodeKindDto::SearchLoop { compare_by, best_output, candidates, nodes, outputs } => {
                let inside = OuterCanvases::new(by_name, &dto.name, self.provided_by(candidates), outer);
                NodeKind::SearchLoop(SearchLoop {
                    compare_by: *compare_by,
                    best_output: best_output.clone(),
                    candidates: candidates.clone(),
                    canvas: self.canvas_of(nodes, &VariablesVersion::LoopRunStart(dto.name.clone()), Some(&inside), host, hashes)?,
                    outputs: outputs.clone(),
                })
            }
            NodeKindDto::RepeatLoop { variables, break_when, nodes, outputs } => {
                let inside = OuterCanvases::new(by_name, &dto.name, HashSet::new(), outer);
                let start = VariablesVersion::LoopRunStart(dto.name.clone());
                let canvas = self.canvas_of(nodes, &start, Some(&inside), host, hashes)?;
                let end_version = self.end_version(&dto.name, &canvas, outputs, break_when)?;
                NodeKind::RepeatLoop(RepeatLoop {
                    variables: variables.clone(),
                    break_when: break_when.clone(),
                    canvas,
                    outputs: outputs.clone(),
                    end_version,
                })
            }
        };
        Ok(AlgorithmNode { name: dto.name.clone(), input, kind, variables_version })
    }

    /// The one copy a repeat loop's outputs and stop rules read through their pipes.
    fn end_version(
        &self,
        name: &InputId,
        canvas: &Canvas,
        outputs: &[OutputDto],
        break_when: &[BreakRuleDto],
    ) -> Result<VariablesVersion, Problems> {
        let ends: Vec<&AlgorithmNode> = outputs
            .iter()
            .map(|output| &output.from)
            .chain(break_when.iter().flat_map(|rule| [&rule.input_id, &rule.compared_to]))
            .filter_map(|id| canvas.node_read_by(id))
            .collect();
        let label = format!("{name}'s outputs and stop rules");
        self.variables_version(&label, &ends, true, &VariablesVersion::LoopRunStart(name.clone()))
    }

    fn duplicate_names(&self, nodes: &[AlgorithmNodeDto]) -> Problems {
        let mut seen = HashSet::new();
        let mut reported = HashSet::new();
        Problems::new(
            nodes
                .iter()
                .filter(|node| !seen.insert(&node.name) && reported.insert(&node.name))
                .map(|node| format!("two blocks are named {}", node.name))
                .collect(),
        )
    }
}
