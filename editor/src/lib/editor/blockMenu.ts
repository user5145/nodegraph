import type { NewBlockKind } from './newBlock'

export type BlockMenuItem = {
  kind: NewBlockKind
  label: string
  description: string
}

export type BlockMenuGroup = {
  name: string
  items: BlockMenuItem[]
}

/** The block menu's entries, group by group, in the order the menu shows them. */
export const BLOCK_MENU: BlockMenuGroup[] = [
  {
    name: 'Calculate',
    items: [
      {
        kind: 'Threshold',
        label: 'Threshold',
        description: 'Compares one input with a value and passes one of two others',
      },
      {
        kind: 'Axes',
        label: 'Table',
        description: 'Looks a value up between points you enter',
      },
      {
        kind: 'Sum',
        label: 'Sum',
        description: 'Adds all its inputs together',
      },
      {
        kind: 'Multiply',
        label: 'Multiply',
        description: 'Multiplies all its inputs together',
      },
      {
        kind: 'Divide',
        label: 'Divide',
        description: 'Divides its first input by each of the others, in turn',
      },
    ],
  },
  {
    name: 'Code',
    items: [
      {
        kind: 'HostDynamicBlock',
        label: 'Lambda',
        description: "Runs the host's code of the same name; its mock code stands in here",
      },
      {
        kind: 'WasmDynamicBlock',
        label: 'Code',
        description: 'Runs its own code, written here, in every run',
      },
    ],
  },
  {
    name: 'Loops',
    items: [
      {
        kind: 'RepeatLoop',
        label: 'Repeat loop',
        description: 'Runs the blocks inside until a stop rule holds, carrying its variables',
      },
      {
        kind: 'SearchLoop',
        label: 'Search loop',
        description: 'Tries candidates through the blocks inside and keeps the best',
      },
      {
        kind: 'ChangeVariable',
        label: 'Change variables',
        description:
          'Sets variables for the blocks after it, such as the next run of a repeat loop',
      },
    ],
  },
]
