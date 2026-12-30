import type { BlockKind } from '$lib/editor/algorithmDefinition'

/** A repeat or a search loop: a block with a canvas of blocks inside it. */
export type LoopKind = Extract<
  BlockKind,
  {
    kind: 'RepeatLoop' | 'SearchLoop'
  }
>

export function isLoop(kind: BlockKind | null | undefined): kind is LoopKind {
  return kind?.kind === 'RepeatLoop' || kind?.kind === 'SearchLoop'
}
