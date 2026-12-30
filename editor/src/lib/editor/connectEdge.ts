import { type BlockKind, BreakCondition } from '$lib/editor/algorithmDefinition'
import type { EdgePlace } from './edgeRowsOf'
import { isLoop } from './isLoop'
import { NAME_RULES } from './nameRules'
import { numberedName } from './numberedName'

/**
 * Points the inner-edge port at [place] of [loop] at block [id]; '' disconnects it, which removes
 * a variable, a stop rule or an output altogether. A new variable or output is named after the block
 * it reads, numbered when that name is taken; a block already among the outputs isn't added twice.
 * A new stop rule starts as "more than 0", to be set on its row.
 */
export function connectEdge(loop: BlockKind, place: EdgePlace, id: string): void {
  if (!isLoop(loop)) return
  switch (place.kind) {
    case 'variable':
      if (loop.kind !== 'RepeatLoop') return
      if (id === '') loop.variables.splice(place.index, 1)
      else
        loop.variables[place.index].update = {
          id,
        }
      return
    case 'newVariable':
      if (loop.kind !== 'RepeatLoop' || id === '') return
      loop.variables.push({
        name: {
          id: numberedName(baseOf(id), new Set(loop.variables.map((variable) => variable.name.id))),
        },
        start: {
          id: '',
        },
        update: {
          id,
        },
      })
      return
    case 'stopRule':
      if (loop.kind !== 'RepeatLoop') return
      if (id === '') loop.breakWhen.splice(place.index, 1)
      else
        loop.breakWhen[place.index].inputId = {
          id,
        }
      return
    case 'newStopRule':
      if (loop.kind !== 'RepeatLoop' || id === '') return
      loop.breakWhen.push({
        condition: BreakCondition.enum.MoreThan,
        inputId: {
          id,
        },
        value: 0,
      })
      return
    case 'score':
      if (loop.kind === 'SearchLoop')
        loop.score = {
          id,
        }
      return
    case 'output':
      if (id === '') loop.outputs.splice(place.index, 1)
      else
        loop.outputs[place.index].from = {
          id,
        }
      return
    case 'newOutput':
      if (id === '' || loop.outputs.some((output) => output.from.id === id)) return
      loop.outputs.push({
        name: {
          id: numberedName(
            baseOf(id),
            new Set([
              ...loop.outputs.map((output) => output.name.id),
              ...exposedBy(loop),
            ]),
          ),
        },
        from: {
          id,
        },
      })
  }
}

// `nextLat` gives nextLat; a loop output inside, `check.seen`, gives seen.
function baseOf(id: string): string {
  return id.slice(id.lastIndexOf('.') + 1)
}

// What a search loop exposes besides its outputs, which an output can't be named.
function exposedBy(loop: BlockKind): readonly string[] {
  if (loop.kind !== 'SearchLoop') return []
  return loop.candidates.kind === 'Ranged'
    ? [
        ...NAME_RULES.reserved,
        loop.candidates.range.id.id,
      ]
    : NAME_RULES.reserved
}
