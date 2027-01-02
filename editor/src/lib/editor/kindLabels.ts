import type { BlockKind } from '$lib/editor/algorithmDefinition'

/** What each kind of block is called on its card. */
export const KIND_LABELS: Record<BlockKind['kind'], string> = {
  Constant: 'Constant',
  Sum: 'Sum',
  Multiply: 'Multiply',
  Divide: 'Divide',
  Threshold: 'Threshold',
  HostDynamicBlock: 'Lambda',
  WasmDynamicBlock: 'Code',
  Axes: 'Table',
  RepeatLoop: 'Repeat loop',
  SearchLoop: 'Search loop',
  ChangeVariable: 'Change variables',
}
