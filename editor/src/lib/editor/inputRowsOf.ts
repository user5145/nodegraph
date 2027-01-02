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
  /** A part of a search loop's range, read from around the loop when it starts. */
  | {
      kind: 'range'
      part: RangePart
    }
  /** What a variable change sets the variable [variable] to. */
  | {
      kind: 'change'
      variable: string
    }
  /** The spare row below a lambda's inputs, or a sum's, a product's or a division's: connecting it adds an input. */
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
 * The input rows a block card shows, top to bottom: the rows pipes arrive at. A search loop over a
 * range has its start, end and interval; a repeat loop has none, as its blocks read what they need
 * around it by name. A variable change has the input it passes on, then a row per variable it sets.
 * A lambda, a sum, a product and a division end with a spare row, never stored, so there is always
 * a free port to connect a new input to.
 */
export function inputRowsOf(block: AlgorithmBlock): InputRow[] {
  const kind = block.type
  switch (kind.kind) {
    case 'Constant':
      return []
    case 'Threshold':
      return THRESHOLD_LABELS.map((label, index) => ({
        label,
        id: block.input[index] ?? '',
        place: {
          kind: 'input',
          index,
        },
      }))
    case 'Divide':
      return divisionRowsOf(block)
    case 'Sum':
    case 'Multiply':
    case 'HostDynamicBlock':
    case 'WasmDynamicBlock':
      return [
        ...block.input.map(
          (input, index): InputRow => ({
            label: `in ${index + 1}`,
            id: input,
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
        axis.nameId === kind.outputAxis
          ? []
          : [
              {
                label: axis.nameId,
                id: axis.inputId ?? '',
                place: {
                  kind: 'axis',
                  index,
                },
              },
            ],
      )
    case 'ChangeVariable':
      return [
        {
          label: 'passes on',
          id: block.input[0] ?? '',
          place: {
            kind: 'input',
            index: 0,
          },
        },
        ...Object.entries(kind.variables).map(
          ([variable, source]): InputRow => ({
            label: variable,
            id: source,
            place: {
              kind: 'change',
              variable,
            },
          }),
        ),
      ]
    case 'RepeatLoop':
      return []
    case 'SearchLoop':
      return rangeRowsOf(block)
  }
}

// A search's range reads its start, end and interval around the loop: `candidate from`, `candidate to`, `candidate every`.
function rangeRowsOf(block: AlgorithmBlock): InputRow[] {
  const range = loopRangeOf(block.type)
  if (range === undefined) return []
  return RANGE_PARTS.map((part) => ({
    label: `candidate ${RANGE_WORDS[part]}`,
    id: range[part],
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
      id: block.input[0] ?? '',
      place: {
        kind: 'input',
        index: 0,
      },
    },
    ...divisors.map(
      (input, index): InputRow => ({
        label: `divisor ${index + 1}`,
        id: input,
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
