// @vitest-environment jsdom
import { createRawSnippet, flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import Table from './Table.svelte'

// Rendering tests for the ui/Table wrapper: columns become headers, every row draws one cell per
// column through the snippet, cells carry their column label for the stacked phone layout, and an
// empty list says so.

type Row = {
  path: string
  type: string
}

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

const columns = [
  {
    id: 'path',
    label: 'Path',
  },
  {
    id: 'type',
    label: 'Type',
  },
]

const cell = createRawSnippet(
  (
    row: () => Row,
    column: () => {
      id: string
    },
  ) => ({
    render: () => `<span>${column().id === 'path' ? row().path : row().type}</span>`,
  }),
)

function render(rows: Row[]) {
  target = document.createElement('div')
  document.body.append(target)
  component = mount(Table<Row>, {
    target,
    props: {
      caption: 'Settings',
      columns,
      rows,
      rowKey: (row: Row) => row.path,
      cell,
      rowClass: (row: Row) => (row.type === 'JSON' ? 'marked' : ''),
    },
  })
  flushSync()
  return target
}

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
})

describe('ui/Table', () => {
  it('given rows, when rendered, then each column has a header and each row a labelled cell per column', () => {
    const table = render([
      {
        path: 'retry.timeout',
        type: 'DURATION',
      },
      {
        path: 'features',
        type: 'JSON',
      },
    ])

    expect(
      [
        ...table.querySelectorAll('th'),
      ].map((th) => th.textContent),
    ).toEqual([
      'Path',
      'Type',
    ])
    const cells = [
      ...table.querySelectorAll<HTMLTableCellElement>('tbody td'),
    ]
    expect(cells.map((td) => td.textContent)).toEqual([
      'retry.timeout',
      'DURATION',
      'features',
      'JSON',
    ])
    expect(cells.map((td) => td.dataset.label)).toEqual([
      'Path',
      'Type',
      'Path',
      'Type',
    ])
    expect(
      [
        ...table.querySelectorAll('tbody tr'),
      ].map((tr) => tr.classList.contains('marked')),
    ).toEqual([
      false,
      true,
    ])
  })

  it('given no rows, when rendered, then one cell spanning every column says it is empty', () => {
    const empty = render([]).querySelector('tbody td')

    expect(empty?.textContent).toBe('Nothing here yet.')
    expect(empty?.getAttribute('colspan')).toBe('2')
  })
})
