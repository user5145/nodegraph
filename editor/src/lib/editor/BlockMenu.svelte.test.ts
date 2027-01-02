// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import BlockMenu from './BlockMenu.svelte'
import type { NewBlockKind } from './newBlock'

// The block menu: kinds in groups, a filter, and adding by a press.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
})

function render(added: NewBlockKind[] = []) {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(BlockMenu, {
    target,
    props: {
      loops: [
        {
          key: 'savings',
          label: 'savings',
        },
      ],
      target: 'savings',
      ontarget: () => {},
      onadd: (kind: NewBlockKind) => added.push(kind),
    },
  })
  flushSync()
  return target
}

const itemsOf = (menu: HTMLElement) =>
  [
    ...menu.querySelectorAll('button.item'),
  ].map((item) => item.getAttribute('aria-label'))

function filterBy(menu: HTMLElement, text: string) {
  const input = menu.querySelector('input') as HTMLInputElement
  input.value = text
  input.dispatchEvent(
    new Event('input', {
      bubbles: true,
    }),
  )
  flushSync()
}

describe('block menu', () => {
  it('given the menu, when shown, then every kind is listed in its group and the picked loop is the target', () => {
    const menu = render()

    expect(itemsOf(menu)).toEqual([
      'Add Threshold',
      'Add Table',
      'Add Sum',
      'Add Multiply',
      'Add Divide',
      'Add Lambda',
      'Add Code',
      'Add Repeat loop',
      'Add Search loop',
      'Add Change variables',
    ])
    expect(
      [
        ...menu.querySelectorAll('h3'),
      ].map((group) => group.textContent),
    ).toEqual([
      'Calculate',
      'Code',
      'Loops',
    ])
    expect(menu.querySelector('.ui-select__value')?.textContent?.trim()).toBe('savings')
  })

  it('given a kind, when pressed, then that kind is added', () => {
    const added: NewBlockKind[] = []
    const menu = render(added)

    ;(menu.querySelector('button[aria-label="Add Search loop"]') as HTMLButtonElement).click()

    expect(added).toEqual([
      'SearchLoop',
    ])
  })

  it('given a filter, when typed, then only kinds whose name or description match stay, and nothing matching says so', () => {
    const menu = render()

    filterBy(menu, 'candidates')
    expect(itemsOf(menu)).toEqual([
      'Add Search loop',
    ])

    filterBy(menu, 'zzz')
    expect(itemsOf(menu)).toEqual([])
    expect(menu.querySelector('.none')?.textContent).toBe('No block matches "zzz".')
  })
})
