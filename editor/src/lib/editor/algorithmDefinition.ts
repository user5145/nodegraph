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

export const LoopRange = z.object({
  id: BlockId,
  unitLabel: z.string(),
  start: BlockId,
  end: BlockId,
  interval: BlockId,
})
export type LoopRange = z.infer<typeof LoopRange>

export const LoopInput = z.object({
  id: BlockId,
  unitLabel: z.string(),
  source: BlockId.nullable(),
})
export type LoopInput = z.infer<typeof LoopInput>

export const LoopVariable = z.object({
  name: BlockId,
  start: BlockId,
  update: BlockId,
})
export type LoopVariable = z.infer<typeof LoopVariable>

export const LoopOutput = z.object({
  name: BlockId,
  from: BlockId,
})
export type LoopOutput = z.infer<typeof LoopOutput>

export const BreakRule = z.object({
  condition: BreakCondition,
  inputId: BlockId,
  value: z.number(),
})
export type BreakRule = z.infer<typeof BreakRule>

const CandidateSlot = z.object({
  id: BlockId,
  unitLabel: z.string(),
})

const Candidate = z.object({
  inputs: z.array(BlockId.nullable()),
})

export const SearchCandidates = z.discriminatedUnion('kind', [
  z.object({
    slots: z.array(CandidateSlot),
    candidates: z.array(Candidate),
    kind: z.literal('Listed'),
  }),
  z.object({
    range: LoopRange,
    kind: z.literal('Ranged'),
  }),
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

/**
 * A lambda: the host's lambda of the block's name works out its value, from the block's inputs and
 * the variables it sees. `mockWasm` (base64) runs in its place where the host can't; empty for now.
 */
export const HostDynamicBlockKind = z.object({
  expectedInputs: z.array(BlockId),
  mockWasm: z.string(),
  kind: z.literal('HostDynamicBlock'),
})
export type HostDynamicBlockKind = z.infer<typeof HostDynamicBlockKind>

const MultiplyKind = z.object({
  unitLabel: z.string(),
  kind: z.literal('Multiply'),
})

// Loops hold blocks, and blocks can be loops.
// zod docs: https://zod.dev/api#recursive-objects
// "To define a self-referential type, use a getter on the key."
// "This lets JavaScript resolve the cyclical schema at runtime."
export const RepeatLoopKind = z.object({
  range: LoopRange,
  inputs: z.array(LoopInput),
  variables: z.array(LoopVariable),
  breakWhen: z.array(BreakRule),
  get nodes() {
    return z.array(AlgorithmBlock)
  },
  outputs: z.array(LoopOutput),
  kind: z.literal('RepeatLoop'),
})
export type RepeatLoopKind = z.infer<typeof RepeatLoopKind>

export const SearchLoopKind = z.object({
  compareBy: CompareBy,
  score: BlockId,
  inputs: z.array(LoopInput),
  candidates: SearchCandidates,
  get nodes() {
    return z.array(AlgorithmBlock)
  },
  outputs: z.array(LoopOutput),
  kind: z.literal('SearchLoop'),
})
export type SearchLoopKind = z.infer<typeof SearchLoopKind>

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
  MultiplyKind,
  RepeatLoopKind,
  SearchLoopKind,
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
