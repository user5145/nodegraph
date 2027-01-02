// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import InputList from './InputList.svelte'

// The sidebar's inputs: listing, outlining readers, adding and removing, and host inputs' mock values.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
})

type Calls = {
  highlighted: (string | null)[]
  added: string[]
  removed: string[]
  mocked: [
    string,
    number,
  ][]
}

function render(
  highlighted: string | null = null,
  calls: Calls = {
    highlighted: [],
    added: [],
    removed: [],
    mocked: [],
  },
) {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(InputList, {
    target,
    props: {
      host: [
        {
          id: 'rate',
          readers: 2,
        },
        {
          id: 'fatPercent',
          readers: 0,
        },
      ],
      variables: [
        {
          id: 'savings.tax',
          readers: 1,
        },
        {
          id: 'savings.month',
          readers: 0,
        },
      ],
      highlighted,
      onhighlight: (id: string | null) => calls.highlighted.push(id),
      nameProblem: (name: string) => (name === 'rate' ? 'rate is already listed.' : ''),
      onadd: (id: string) => calls.added.push(id),
      onremove: (id: string) => calls.removed.push(id),
      mocks: {
        rate: 2.5,
      },
      onmock: (id: string, value: number) =>
        calls.mocked.push([
          id,
          value,
        ]),
    },
  })
  flushSync()
  return target
}

const entry = (list: HTMLElement, id: string) =>
  [
    ...list.querySelectorAll('button.input'),
  ].find((button) => button.querySelector('.id')?.textContent === id) as HTMLButtonElement

function submitNew(list: HTMLElement, name: string) {
  const input = list.querySelector(
    'input[aria-label="Name of the new host input"]',
  ) as HTMLInputElement
  input.value = name
  input.dispatchEvent(
    new Event('input', {
      bubbles: true,
    }),
  )
  flushSync()
  ;(list.querySelector('form') as HTMLFormElement).requestSubmit()
  flushSync()
}

describe('inputs list', () => {
  it('given host inputs and loop variables, when shown, then each group lists them with how many blocks read them', () => {
    const list = render()

    expect(
      [
        ...list.querySelectorAll('button.input'),
      ].map((button) => button.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual([
      'rate 2 blocks',
      'fatPercent',
      'savings.tax 1 block',
      'savings.month not read',
    ])
    expect(entry(list, 'fatPercent').disabled).toBe(true)
  })

  it('given host inputs, one with a mock value set, when shown, then each shows its mock, 0 where none is set, and loop variables have none', () => {
    const list = render()

    const mocks = [
      ...list.querySelectorAll<HTMLInputElement>('input[aria-label^="Mock value of"]'),
    ]
    expect(mocks.map((mock) => `${mock.getAttribute('aria-label')} = ${mock.value}`)).toEqual([
      'Mock value of rate = 2.5',
      'Mock value of fatPercent = 0',
    ])
  })

  it("given a host input's mock, when a number is typed, then it is handed back for that input", () => {
    const calls: Calls = {
      highlighted: [],
      added: [],
      removed: [],
      mocked: [],
    }
    const list = render(null, calls)
    const mock = list.querySelector(
      'input[aria-label="Mock value of fatPercent"]',
    ) as HTMLInputElement

    mock.value = '7'
    mock.dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    )

    expect(calls.mocked).toEqual([
      [
        'fatPercent',
        7,
      ],
    ])
  })

  it('given an input, when pressed, then its readers are outlined; pressed again while outlined, they are not', () => {
    const calls: Calls = {
      highlighted: [],
      added: [],
      removed: [],
      mocked: [],
    }
    const list = render('savings.tax', calls)

    entry(list, 'rate').click()
    entry(list, 'savings.tax').click()

    expect(calls.highlighted).toEqual([
      'rate',
      null,
    ])
    expect(entry(list, 'savings.tax').getAttribute('aria-pressed')).toBe('true')
  })

  it('given a name already listed, when added, then the list says why and adds nothing', () => {
    const calls: Calls = {
      highlighted: [],
      added: [],
      removed: [],
      mocked: [],
    }
    const list = render(null, calls)

    submitNew(list, 'rate')

    expect(calls.added).toEqual([])
    expect(list.querySelector('[role="alert"]')?.textContent).toBe('rate is already listed.')
  })

  it('given a new name, when added, then it is added as a host input and the field is emptied', () => {
    const calls: Calls = {
      highlighted: [],
      added: [],
      removed: [],
      mocked: [],
    }
    const list = render(null, calls)

    submitNew(list, ' goal ')

    expect(calls.added).toEqual([
      'goal',
    ])
    expect(
      (list.querySelector('input[aria-label="Name of the new host input"]') as HTMLInputElement)
        .value,
    ).toBe('')
  })

  it('given a host input nothing reads, when its ✕ (in place of its count) is pressed, then it is removed; a loop variable nothing reads has none', () => {
    const calls: Calls = {
      highlighted: [],
      added: [],
      removed: [],
      mocked: [],
    }
    const list = render(null, calls)

    ;(
      list.querySelector(
        'button[aria-label="Remove fatPercent: no block reads it"]',
      ) as HTMLButtonElement
    ).click()

    expect(calls.removed).toEqual([
      'fatPercent',
    ])
    expect(list.querySelectorAll('button.remove')).toHaveLength(1)
  })
})
