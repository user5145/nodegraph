// @vitest-environment jsdom
import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import LoopPartName from './LoopPartName.svelte'

// A loop part's name: clicking it opens a popup to rename it, and an input's to set its unit too.

let target: HTMLElement
let component: Record<string, unknown> | undefined
let renamed: string[]
let units: string[]

afterEach(() => {
  if (component) unmount(component)
  target.remove()
  component = undefined
})

async function renderOpened() {
  target = document.createElement('div')
  document.body.appendChild(target)
  renamed = []
  units = []
  component = mount(LoopPartName, {
    target,
    props: {
      part: 'input',
      name: 'income',
      unit: 'EUR/mo',
      loop: 'savings',
      nameProblem: (name: string) =>
        name === 'interest' ? 'A block here is already named interest.' : '',
      onrename: (name: string) => renamed.push(name),
      onunit: (unit: string) => units.push(unit),
    },
  })
  flushSync()
  ;(target.querySelector('.ui-btn.loop-part-name') as HTMLElement).click()
  // bits-ui puts the popup in place a tick or two after opening.
  flushSync()
  await tick()
  await tick()
}

// The popup renders at the end of the page, outside the row.
function popup(): HTMLElement {
  return document.querySelector('[aria-label="Input income of savings"]') as HTMLElement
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

describe('a loop input name', () => {
  it('given its name, when clicked, then a popup opens with its name selected and its unit', async () => {
    await renderOpened()

    const [name, unit] = popup().querySelectorAll('input')
    expect(target.textContent?.replace(/\s+/g, ' ').trim()).toBe('income EUR/mo')
    expect(document.activeElement).toBe(name)
    expect(unit.value).toBe('EUR/mo')
  })

  it('given its popup, when a free name is committed, then it is renamed', async () => {
    await renderOpened()

    commit(popup().querySelectorAll('input')[0], 'incomeRate')

    expect(renamed).toEqual([
      'incomeRate',
    ])
  })

  it('given its popup, when a taken name is typed, then it says why and nothing is renamed', async () => {
    await renderOpened()

    commit(popup().querySelectorAll('input')[0], 'interest')

    expect(popup().textContent).toContain('A block here is already named interest.')
    expect(renamed).toEqual([])
  })

  it('given its popup, when a unit is committed, then it is handed back', async () => {
    await renderOpened()

    commit(popup().querySelectorAll('input')[1], 'm/s')

    expect(units).toEqual([
      'm/s',
    ])
  })
})

describe('a loop variable name', () => {
  it('given a variable, when its name is clicked and a new one entered, then it is renamed and the popup closes: a variable has no unit', async () => {
    target = document.createElement('div')
    document.body.appendChild(target)
    renamed = []
    component = mount(LoopPartName, {
      target,
      props: {
        part: 'variable',
        name: 'balance',
        loop: 'savings',
        nameProblem: () => '',
        onrename: (name: string) => renamed.push(name),
      },
    })
    flushSync()
    ;(
      target.querySelector('[aria-label="savings variable balance: rename"]') as HTMLElement
    ).click()
    flushSync()
    await tick()
    await tick()

    const fields = document.querySelectorAll<HTMLInputElement>(
      '[aria-label="Variable balance of savings"] input',
    )
    // Its only field: Tab never leaves it, so Enter is what finishes.
    fields[0].value = 'owed'
    fields[0].dispatchEvent(
      new Event('input', {
        bubbles: true,
      }),
    )
    fields[0].dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    )
    flushSync()
    await tick()
    await tick()

    expect(fields).toHaveLength(1)
    expect(renamed).toEqual([
      'owed',
    ])
    expect(document.querySelector('[aria-label="Variable balance of savings"]')).toBeNull()
  })
})
