import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'
import type { ConstantValue } from './constantValue'
import { loopRangeOf } from './loopRangeOf'

/**
 * The line under a card's name saying what the block does. A search's range reads its parts around
 * the loop, where its card stands: [named] gives the constant a part reads there, shown by its value.
 */
export function blockSummary(
  node: AlgorithmBlock,
  named: (id: string) => ConstantValue | undefined,
): string {
  const rangePart = (read: string) => (read === '' ? '?' : String(named(read)?.value ?? read))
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
    case 'HostDynamicBlock':
    case 'WasmDynamicBlock':
      return counted(node.input.length, 'input')
    case 'Axes':
      return `${kind.interpolation.toLowerCase()} · ${kind.points.length} points`
    case 'RepeatLoop':
      return `${counted(Object.keys(kind.variables).length, 'variable')} · ${counted(kind.breakWhen.length, 'stop rule')}`
    case 'SearchLoop': {
      const best = `${kind.compareBy === 'HigherWins' ? 'highest' : 'lowest'} ${kind.bestOutput === '' ? '?' : kind.bestOutput} wins`
      const range = loopRangeOf(kind)
      return range === undefined
        ? `${counted(kind.candidates.kind === 'Listed' ? kind.candidates.candidates.length : 0, 'candidate')} · ${best}`
        : `${rangePart(range.start)}…${rangePart(range.end)} every ${rangePart(range.interval)} · ${best}`
    }
    case 'ChangeVariable':
      return `sets ${counted(Object.keys(kind.variables).length, 'variable')}`
  }
}

function counted(count: number, noun: string): string {
  return count === 1 ? `1 ${noun}` : `${count} ${noun}s`
}

function resultUnit(unitLabel: string): string {
  return unitLabel === '' ? '' : ` · ${unitLabel}`
}
