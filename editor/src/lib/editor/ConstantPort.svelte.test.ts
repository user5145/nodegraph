// @vitest-environment jsdom
import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import ConstantPort from './ConstantPort.svelte'

// The constant an input row holds: shown as `name = value unit`, edited or removed in its popup.

let target: HTMLElement
let component: Record<string, unknown> | undefined
let renamed: string[]
let changed: [
  number,
  string,
][]
let removed: number

afterEach(() => {
  if (component) unmount(component)
  target.remove()
  component = undefined
})

async function render(startOpen: boolean) {
  target = document.createElement('div')
  document.body.appendChild(target)
  renamed = []
  changed = []
  removed = 0
  component = mount(ConstantPort, {
    target,
    props: {
      constant: {
        name: 'step',
        value: 5,
        unitLabel: 'mo',
      },
      label: 'amount: in 1',
      startOpen,
      problems: [],
      nameProblem: (name: string) =>
        name === 'amount' ? 'A block here is already named amount.' : '',
      onrename: (name: string) => renamed.push(name),
      onchange: (value: number, unitLabel: string) =>
        changed.push([
          value,
          unitLabel,
        ]),
      onremove: () => removed++,
    },
  })
  flushSync()
  // bits-ui puts the popup in place a tick or two after opening.
  await tick()
  await tick()
}

// The popup renders at the end of the page, outside the row.
function popup(): HTMLElement {
  return document.querySelector('[aria-label="Constant step"]') as HTMLElement
}

function commit(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(
    new Event('input', {
      bubbles: true,
    }),
  )
  input.dispatchEvent(
    new Event('change', {
      bubbles: true,
    }),
  )
  flushSync()
}

describe('a constant in a row', () => {
  it('given a constant, when shown, then the row reads name = value unit and opens no popup by itself', async () => {
    await render(false)

    expect(target.textContent?.replace(/\s+/g, ' ').trim()).toBe('step = 5 mo')
    expect(popup()).toBeNull()
  })

  it('given its popup, when a free name is committed, then it is renamed', async () => {
    await render(true)

    commit(popup().querySelector('input') as HTMLInputElement, 'stepMonths')

    expect(renamed).toEqual([
      'stepMonths',
    ])
  })

  it('given its popup, when a taken name is typed, then it says why and nothing is renamed', async () => {
    await render(true)

    commit(popup().querySelector('input') as HTMLInputElement, 'amount')

    expect(popup().textContent).toContain('A block here is already named amount.')
    expect(renamed).toEqual([])
  })

  it('given its popup, when a value and then a unit are committed, then each is handed back with the other kept', async () => {
    await render(true)

    commit(popup().querySelector('input[aria-label="step value"]') as HTMLInputElement, '7')
    commit(popup().querySelectorAll('input')[2] as HTMLInputElement, 'h')

    expect(changed).toEqual([
      [
        7,
        'mo',
      ],
      [
        5,
        'h',
      ],
    ])
  })

  it('given its popup, when Remove is pressed, then the row lets go of it and the popup closes', async () => {
    await render(true)

    ;(popup().querySelector('[aria-label="Remove constant step"]') as HTMLElement).click()
    await tick()
    await tick()

    expect(removed).toBe(1)
    // bits-ui takes the popup off the page once its closing animation ends, which jsdom never runs.
    expect(popup()?.getAttribute('data-state')).toBe('closed')
  })
})
