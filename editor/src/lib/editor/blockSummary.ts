import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import type { ConstantValue } from './constantValue'

/**
 * The line under a card's name saying what the block does. A loop's range reads its parts around
 * the loop, where its card stands: [named] gives the constant a part reads there, shown by its value.
 */
export function blockSummary(
  node: AlgorithmBlock,
  named: (id: string) => ConstantValue | undefined,
): string {
  const rangePart = (read: { id: string }) =>
    read.id === '' ? '?' : String(named(read.id)?.value ?? read.id)
  const kind = node.type
  switch (kind.kind) {
    case 'Constant':
      return `${kind.value}${kind.unitLabel ? ` ${kind.unitLabel}` : ''}`
    case 'Threshold':
      return `above ${kind.value}${kind.unitLabel ? ` ${kind.unitLabel}` : ''}`
    case 'Sum':
      return `adds ${counted(node.input.length, 'input')}${resultUnit(kind.unitLabel)}`
    case 'Multiply':
      return `multiplies ${counted(node.input.length, 'input')}${resultUnit(kind.unitLabel)}`
    case 'Divide':
      return `dividend ÷ ${counted(Math.max(node.input.length - 1, 0), 'divisor')}${resultUnit(kind.unitLabel)}`
    case 'Lambda':
      return counted(node.input.length, 'input')
    case 'Axes':
      return `${kind.interpolation.toLowerCase()} · ${kind.points.length} points`
    case 'RepeatLoop':
      return `${kind.range.id.id} ${rangePart(kind.range.start)}…${rangePart(kind.range.end)} every ${rangePart(kind.range.interval)}`
    case 'SearchLoop':
      return `${kind.compareBy === 'HIGHER_WINS' ? 'highest' : 'lowest'} ${kind.score.id} wins`
  }
}

function counted(count: number, noun: string): string {
  return count === 1 ? `1 ${noun}` : `${count} ${noun}s`
}

function resultUnit(unitLabel: string): string {
  return unitLabel === '' ? '' : ` · ${unitLabel}`
}
