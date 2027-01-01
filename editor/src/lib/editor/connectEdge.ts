import {
  type AlgorithmBlock,
  type BlockKind,
  BreakCondition,
} from '$lib/editor/algorithmDefinition'
import { compareWithNumber } from './compareWithNumber'
import type { EdgePlace } from './edgeRowsOf'
import { isLoop } from './isLoop'
import { NAME_RULES } from './nameRules'
import { numberedName } from './numberedName'
import type { Scope } from './scopeOf'

/**
 * Points the inner-edge port at [place] of [loop] at block [id]; '' disconnects it, which removes a
 * stop rule or an output altogether. A new output is named after the block it reads, numbered when
 * that name is taken; a block already among the outputs isn't added twice. A new stop rule starts
 * as "more than 0", compared with a new constant inside the loop, free in [scope], the scope of the
 * loop's canvas, and anywhere in the definition whose top level is [everywhere]; both are set on
 * its row.
 */
export function connectEdge(
  loop: BlockKind,
  place: EdgePlace,
  id: string,
  scope: Scope,
  everywhere: AlgorithmBlock[],
): void {
  if (!isLoop(loop)) return
  switch (place.kind) {
    case 'stopRule':
      if (loop.kind !== 'RepeatLoop') return
      if (id === '') loop.breakWhen.splice(place.index, 1)
      else loop.breakWhen[place.index].inputId = id
      return
    case 'newStopRule':
      if (loop.kind !== 'RepeatLoop' || id === '') return
      loop.breakWhen.push({
        condition: BreakCondition.enum.MoreThan,
        inputId: id,
        comparedTo: '',
      })
      // The rule as stored in the loop, not the object it was made from.
      compareWithNumber(loop.nodes, loop.breakWhen[loop.breakWhen.length - 1], 0, scope, everywhere)
      return
    case 'bestOutput':
      if (loop.kind === 'SearchLoop') loop.bestOutput = id
      return
    case 'output':
      if (id === '') loop.outputs.splice(place.index, 1)
      else loop.outputs[place.index].from = id
      return
    case 'newOutput':
      if (id === '' || loop.outputs.some((output) => output.from === id)) return
      loop.outputs.push({
        name: numberedName(
          baseOf(id),
          new Set([
            ...loop.outputs.map((output) => output.name),
            ...(loop.kind === 'SearchLoop' ? NAME_RULES.reserved : []),
          ]),
        ),
        from: id,
      })
  }
}

// `nextLat` gives nextLat; a loop output inside, `check.seen`, gives seen.
function baseOf(id: string): string {
  return id.slice(id.lastIndexOf('.') + 1)
}
