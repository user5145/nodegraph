import type { BlockKind, LoopOutput } from '$lib/editor/algorithmDefinition'

/** Where an inner-edge port's id lives in the loop. A new-stop-rule or new-output port adds one when a pipe lands. */
export type EdgePlace =
  | {
      kind: 'stopRule'
      index: number
    }
  | {
      kind: 'newStopRule'
    }
  | {
      kind: 'bestOutput'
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
 * The rows on the inner edge of a loop's canvas, top to bottom, one row each: the rules that stop
 * the loop after a run, with a port to add one (repeat loop), or the output whose best value wins
 * (search loop), then the outputs and a port to add one. These read blocks inside the loop, so
 * they take pipes; a stop rule may read the loop's variables too, picked on a row of its own under
 * the port that adds one.
 */
export function edgeRowsOf(loop: BlockKind): EdgeRow[] {
  if (loop.kind === 'RepeatLoop')
    return [
      heading('Stop when, after a run'),
      ...loop.breakWhen.map((rule, index) =>
        port(`stop rule ${index + 1}`, rule.inputId, {
          kind: 'stopRule',
          index,
        }),
      ),
      port('new stop rule', '', {
        kind: 'newStopRule',
      }),
      ...(Object.keys(loop.variables).length > 0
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
      port('best output', loop.bestOutput, {
        kind: 'bestOutput',
      }),
      ...outputRows(loop.outputs),
    ]
  return []
}

function outputRows(outputs: LoopOutput[]): EdgeRow[] {
  return [
    heading('Outputs'),
    ...outputs.map((output, index) =>
      port(output.name, output.from, {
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
