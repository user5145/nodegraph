/**
 * The definition format: what an exported file holds and an import reads back. Each schema is
 * both the check a file must pass and, through z.infer, the type the editor works with.
 * Fields are listed in the order an export writes them (blocks' `kind` last), so a file that is
 * imported and exported again comes out the same.
 */
import { z } from 'zod'

export const BreakCondition = z.enum({
  MoreThan: 'MoreThan',
  LessThan: 'LessThan',
  AtLeast: 'AtLeast',
  AtMost: 'AtMost',
  Equals: 'Equals',
  NotEquals: 'NotEquals',
})
export type BreakCondition = z.infer<typeof BreakCondition>

export const CompareBy = z.enum({
  HigherWins: 'HigherWins',
  LowerWins: 'LowerWins',
})
export type CompareBy = z.infer<typeof CompareBy>

export const Interpolation = z.enum({
  Step: 'Step',
  Linear: 'Linear',
})
export type Interpolation = z.infer<typeof Interpolation>

export const OutOfRangePolicy = z.enum({
  Error: 'Error',
  Clamp: 'Clamp',
  Off: 'Off',
})
export type OutOfRangePolicy = z.infer<typeof OutOfRangePolicy>

/** A block's name, and how other blocks and loops point at it. */
export const BlockId = z.string()
export type BlockId = z.infer<typeof BlockId>

const AxisId = z.string()

export const TableAxis = z.object({
  nameId: AxisId,
  inputId: BlockId.nullable(),
  clampMaxValue: z.number().nullable(),
  clampMinValue: z.number().nullable(),
  unitLabel: z.string(),
})
export type TableAxis = z.infer<typeof TableAxis>

const PointValue = z.object({
  value: z.number(),
  axisId: AxisId,
})

export const TablePoint = z.object({
  coord: z.array(PointValue),
})
export type TablePoint = z.infer<typeof TablePoint>

/** A repeat loop variable's value at the loop's first run. */
export const VariableValue = z.object({
  kind: z.literal('NumberValue'),
  value: z.number(),
})
export type VariableValue = z.infer<typeof VariableValue>

/** What the canvas around a loop reads as `<loop>.<name>`: the value of the block `from` inside. */
export const LoopOutput = z.object({
  name: BlockId,
  from: BlockId,
})
export type LoopOutput = z.infer<typeof LoopOutput>

/** Stops a repeat loop after a run: the value of `inputId`, compared by `condition` with the value of `comparedTo`. */
export const BreakRule = z.object({
  condition: BreakCondition,
  inputId: BlockId,
  comparedTo: BlockId,
})
export type BreakRule = z.infer<typeof BreakRule>

/** One listed candidate: each slot read inside (the key) gets the value of the id read around the loop. */
const Candidate = z.object({
  id: z.string(),
  inputs: z.record(BlockId, BlockId),
})

/** One candidate per value from `start` to `end`, every `interval`: ids read around the loop. */
export const RangedCandidates = z.object({
  start: BlockId,
  end: BlockId,
  interval: BlockId,
  kind: z.literal('Ranged'),
})
export type RangedCandidates = z.infer<typeof RangedCandidates>

export const SearchCandidates = z.discriminatedUnion('kind', [
  z.object({
    candidates: z.array(Candidate),
    kind: z.literal('Listed'),
  }),
  RangedCandidates,
])
export type SearchCandidates = z.infer<typeof SearchCandidates>

export const TableKind = z.object({
  axes: z.array(TableAxis),
  outputAxis: AxisId,
  points: z.array(TablePoint),
  interpolation: Interpolation,
  outOfRange: OutOfRangePolicy,
  kind: z.literal('Axes'),
})
export type TableKind = z.infer<typeof TableKind>

const ConstantKind = z.object({
  value: z.number(),
  unitLabel: z.string(),
  kind: z.literal('Constant'),
})

const DivideKind = z.object({
  unitLabel: z.string(),
  kind: z.literal('Divide'),
})

/** The SHA-256 a block's code had when its Wasm was built: 64 lowercase hex digits, empty before any build. */
const SourceSha256 = z
  .string()
  .regex(/^(?:[0-9a-f]{64})?$/)
  .default('')

/**
 * A lambda: the host's lambda of the block's name works out its value, from the block's inputs and
 * the variables it sees. Where the host can't, as in this editor, its mock runs in its place:
 * `mockWasm` (base64), built from the AssemblyScript `mockSource`, whose SHA-256 at that build is
 * `mockSourceSha256` (64 lowercase hex digits, empty before any build). Files from before mock code
 * read as having none.
 * zod docs: https://zod.dev/api#prefaults "If the input is `undefined`, the default value is eagerly
 * returned."
 */
export const HostDynamicBlockKind = z.object({
  expectedInputs: z.array(BlockId),
  mockWasm: z.string(),
  mockSource: z.string().default(''),
  mockSourceSha256: SourceSha256,
  kind: z.literal('HostDynamicBlock'),
})
export type HostDynamicBlockKind = z.infer<typeof HostDynamicBlockKind>

/**
 * A code block: works out its value with its own Wasm, `calculateWasm` (base64), in every run, from
 * its inputs and the variables it sees; it never takes a lambda from the host. Built from the
 * AssemblyScript `calculateSource`, whose SHA-256 at that build is `calculateSourceSha256`.
 */
export const WasmDynamicBlockKind = z.object({
  expectedInputs: z.array(BlockId),
  calculateWasm: z.string(),
  calculateSource: z.string().default(''),
  calculateSourceSha256: SourceSha256,
  kind: z.literal('WasmDynamicBlock'),
})
export type WasmDynamicBlockKind = z.infer<typeof WasmDynamicBlockKind>

const MultiplyKind = z.object({
  unitLabel: z.string(),
  kind: z.literal('Multiply'),
})

// Loops hold blocks, and blocks can be loops.
// zod docs: https://zod.dev/api#recursive-objects
// "To define a self-referential type, use a getter on the key."
// "This lets JavaScript resolve the cyclical schema at runtime."
/**
 * Runs its blocks until a run after which any of `breakWhen` holds. Blocks inside read its
 * `variables` as `<loop>.<name>`; a ChangeVariable inside changes them for the next run.
 */
export const RepeatLoopKind = z.object({
  variables: z.record(BlockId, VariableValue),
  breakWhen: z.array(BreakRule),
  get nodes() {
    return z.array(AlgorithmBlock)
  },
  outputs: z.array(LoopOutput),
  kind: z.literal('RepeatLoop'),
})
export type RepeatLoopKind = z.infer<typeof RepeatLoopKind>

/** Runs its blocks once per candidate, which they read as `candidate`, and keeps the best `bestOutput`. */
export const SearchLoopKind = z.object({
  compareBy: CompareBy,
  bestOutput: BlockId,
  candidates: SearchCandidates,
  get nodes() {
    return z.array(AlgorithmBlock)
  },
  outputs: z.array(LoopOutput),
  kind: z.literal('SearchLoop'),
})
export type SearchLoopKind = z.infer<typeof SearchLoopKind>

/**
 * Passes its one input on unchanged, and gives the blocks downstream of it a copy of the variables
 * where each key takes the value of the id it names.
 */
export const ChangeVariableKind = z.object({
  variables: z.record(BlockId, BlockId),
  kind: z.literal('ChangeVariable'),
})
export type ChangeVariableKind = z.infer<typeof ChangeVariableKind>

const SumKind = z.object({
  unitLabel: z.string(),
  kind: z.literal('Sum'),
})

export const ThresholdKind = z.object({
  value: z.number(),
  unitLabel: z.string(),
  kind: z.literal('Threshold'),
})
export type ThresholdKind = z.infer<typeof ThresholdKind>

export const BlockKind = z.discriminatedUnion('kind', [
  TableKind,
  ConstantKind,
  DivideKind,
  HostDynamicBlockKind,
  WasmDynamicBlockKind,
  MultiplyKind,
  RepeatLoopKind,
  SearchLoopKind,
  ChangeVariableKind,
  SumKind,
  ThresholdKind,
])
export type BlockKind = z.infer<typeof BlockKind>

/** A block: what it does (`type`), the blocks it reads (`input`) and where its card sits. */
export const AlgorithmBlock = z.object({
  name: BlockId,
  get type() {
    return BlockKind
  },
  input: z.array(BlockId),
  uiPosX: z.number(),
  uiPosY: z.number(),
  minWidth: z.number(),
  minHeight: z.number(),
})
export type AlgorithmBlock = z.infer<typeof AlgorithmBlock>

/** `generatedAt` is when the file was exported, in UTC; an export always writes it. */
export const AlgorithmDefinition = z.object({
  name: z.string(),
  generatedAt: z.string().optional(),
  nodes: z.array(AlgorithmBlock),
})
export type AlgorithmDefinition = z.infer<typeof AlgorithmDefinition>
