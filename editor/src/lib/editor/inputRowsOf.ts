import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import { loopRangeOf } from './loopRangeOf'
import { RANGE_PARTS, RANGE_WORDS, type RangePart } from './rangePart'

/** Where a row's id lives in the block, so the card can write a new source back to the right field. */
export type InputPlace =
  | {
      kind: 'input'
      index: number
    }
  | {
      kind: 'axis'
      index: number
    }
  | {
      kind: 'loopInput'
      index: number
    }
  /** A part of a loop's range, read from around the loop when it starts. */
  | {
      kind: 'range'
      part: RangePart
    }
  /** Where a repeat loop's variable starts, read from around the loop. */
  | {
      kind: 'variableStart'
      index: number
    }
  /** The spare row below a lambda's or a loop's inputs: connecting it adds an input. */
  | {
      kind: 'spare'
    }

export type InputRow = {
  label: string
  /** The id the row reads; '' when nothing is connected. */
  id: string
  place: InputPlace
}

const THRESHOLD_LABELS = [
  'compared',
  'if above',
  'otherwise',
]

/**
 * The input rows a block card shows, top to bottom: the rows pipes arrive at. A loop starts with
 * its range's start, end and interval, then a repeat loop's variables' starts. A lambda and a loop
 * end with a spare row, never stored, so there is always a free port to connect a new input to.
 */
export function inputRowsOf(block: AlgorithmBlock): InputRow[] {
  const kind = block.type
  switch (kind.kind) {
    case 'Constant':
      return []
    case 'Threshold':
      return THRESHOLD_LABELS.map((label, index) => ({
        label,
        id: block.input[index]?.id ?? '',
        place: {
          kind: 'input',
          index,
        },
      }))
    case 'Divide':
      return divisionRowsOf(block)
    case 'Sum':
    case 'Multiply':
    case 'Lambda':
      return [
        ...block.input.map(
          (input, index): InputRow => ({
            label: `in ${index + 1}`,
            id: input.id,
            place: {
              kind: 'input',
              index,
            },
          }),
        ),
        spareRow(`in ${block.input.length + 1}`),
      ]
    case 'Axes':
      return kind.axes.flatMap((axis, index) =>
        axis.nameId.id === kind.outputAxis.id
          ? []
          : [
              {
                label: axis.nameId.id,
                id: axis.inputId?.id ?? '',
                place: {
                  kind: 'axis',
                  index,
                },
              },
            ],
      )
    case 'RepeatLoop':
    case 'SearchLoop':
      return [
        ...rangeRowsOf(block),
        ...(kind.kind === 'RepeatLoop'
          ? kind.variables.map(
              (variable, index): InputRow => ({
                label: `${variable.name.id} start`,
                id: variable.start.id,
                place: {
                  kind: 'variableStart',
                  index,
                },
              }),
            )
          : []),
        ...kind.inputs.map(
          (input, index): InputRow => ({
            label: input.id.id,
            id: input.source?.id ?? '',
            place: {
              kind: 'loopInput',
              index,
            },
          }),
        ),
        spareRow('new input'),
      ]
  }
}

// A loop's range reads its start, end and interval around the loop: `month from`, `month to`, `month every`.
function rangeRowsOf(block: AlgorithmBlock): InputRow[] {
  const range = loopRangeOf(block.type)
  if (range === undefined) return []
  return RANGE_PARTS.map((part) => ({
    label: `${range.id.id} ${RANGE_WORDS[part]}`,
    id: range[part].id,
    place: {
      kind: 'range',
      part,
    },
  }))
}

// The dividend has its row even before it is connected; each divisor follows, then the spare row.
function divisionRowsOf(block: AlgorithmBlock): InputRow[] {
  const divisors = block.input.slice(1)
  return [
    {
      label: 'dividend',
      id: block.input[0]?.id ?? '',
      place: {
        kind: 'input',
        index: 0,
      },
    },
    ...divisors.map(
      (input, index): InputRow => ({
        label: `divisor ${index + 1}`,
        id: input.id,
        place: {
          kind: 'input',
          index: index + 1,
        },
      }),
    ),
    spareRow(`divisor ${divisors.length + 1}`),
  ]
}

function spareRow(label: string): InputRow {
  return {
    label,
    id: '',
    place: {
      kind: 'spare',
    },
  }
}
