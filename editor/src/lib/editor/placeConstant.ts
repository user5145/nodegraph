import type { AlgorithmBlock } from '$lib/editor/algorithmDefinition'

/**
 * Puts a constant [name] = [value], no unit, on the canvas of [nodes]; [name] must be free there.
 * Its place and size stay 0: the editor shows it in the row reading it, never as a card.
 */
export function placeConstant(nodes: AlgorithmBlock[], name: string, value: number) {
  nodes.push({
    name: name,
    type: {
      kind: 'Constant',
      value,
      unitLabel: '',
    },
    input: [],
    uiPosX: 0,
    uiPosY: 0,
    minWidth: 0,
    minHeight: 0,
  })
}
