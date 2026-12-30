import type { BlockKind, LoopOutput } from '$lib/editor/algorithmDefinition'

/** Where an inner-edge port's id lives in the loop. A new-variable or new-output port adds one when a pipe lands. */
export type EdgePlace =
  | {
      kind: 'variable'
      index: number
    }
  | {
      kind: 'newVariable'
    }
  | {
      kind: 'stopRule'
      index: number
    }
  | {
      kind: 'newStopRule'
    }
  | {
      kind: 'score'
    }
  | {
      kind: 'output'
      index: number
    }
  | {
      kind: 'newOutput'
    }

export type EdgeRow =
  | {
      kind: 'heading'
      label: string
    }
  | {
      kind: 'port'
      label: string
      /** The inner block the port reads; '' when nothing is connected. */
      id: string
      place: EdgePlace
    }
  /** Under the port that adds a stop rule: a dropdown of the loop's variables to add one on instead. */
  | {
      kind: 'variablePicker'
    }

/**
 * The rows on the inner edge of a loop's canvas, top to bottom, one row each: what each variable is
 * updated from after a run and the rules that stop the loop after a run, each with a port to add one
 * (repeat loop), or the score (search loop), then the outputs and a port to add one. These read
 * blocks inside the loop, so they take pipes; a stop rule may read the loop's variables too, picked
 * on a row of its own under the port that adds one.
 */
export function edgeRowsOf(loop: BlockKind): EdgeRow[] {
  if (loop.kind === 'RepeatLoop')
    return [
      heading('Variables after each run'),
      ...loop.variables.map((variable, index) =>
        port(variable.name.id, variable.update.id, {
          kind: 'variable',
          index,
        }),
      ),
      port('new variable', '', {
        kind: 'newVariable',
      }),
      heading('Stop when, after a run'),
      ...loop.breakWhen.map((rule, index) =>
        port(`stop rule ${index + 1}`, rule.inputId.id, {
          kind: 'stopRule',
          index,
        }),
      ),
      port('new stop rule', '', {
        kind: 'newStopRule',
      }),
      ...(loop.variables.length > 0
        ? [
            {
              kind: 'variablePicker',
            } as const,
          ]
        : []),
      ...outputRows(loop.outputs),
    ]
  if (loop.kind === 'SearchLoop')
    return [
      heading('Best candidate by'),
      port('score', loop.score.id, {
        kind: 'score',
      }),
      ...outputRows(loop.outputs),
    ]
  return []
}

function outputRows(outputs: LoopOutput[]): EdgeRow[] {
  return [
    heading('Outputs'),
    ...outputs.map((output, index) =>
      port(output.name.id, output.from.id, {
        kind: 'output',
        index,
      }),
    ),
    port('new output', '', {
      kind: 'newOutput',
    }),
  ]
}

const heading = (label: string): EdgeRow => ({
  kind: 'heading',
  label,
})

const port = (label: string, id: string, place: EdgePlace): EdgeRow => ({
  kind: 'port',
  label,
  id,
  place,
})
