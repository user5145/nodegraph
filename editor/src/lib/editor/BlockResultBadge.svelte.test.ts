// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BlockResult } from '$lib/run/blockResult'
import BlockResultBadge from './BlockResultBadge.svelte'

// What a card's corner shows of a run: the last value, and every value in the list it opens.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
})

function render(results: BlockResult[]) {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(BlockResultBadge, {
    target,
    props: {
      results,
      stale: false,
      name: 'next',
    },
  })
  flushSync()
}

const value = (number: number): BlockResult => ({
  kind: 'value',
  value: number,
})

describe('block result badge', () => {
  it('given values from every run of a loop, when focused, then it lists them all, in order, numbered', async () => {
    render([
      value(1),
      value(2),
      value(1.23456789),
    ])

    ;(target?.querySelector('button') as HTMLButtonElement).focus()
    await vi.waitFor(() => expect(document.querySelector('.ui-tooltip__content')).not.toBeNull())

    expect(target?.querySelector('.value')?.textContent).toBe('1.23457')
    expect(
      [
        ...document.querySelectorAll('.ui-tooltip__content .entry'),
      ].map((entry) => entry.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual([
      '1. 1',
      '2. 2',
      '3. 1.23456789',
    ])
  })

  it('given an error last, when focused, then the list ends with its reason', async () => {
    render([
      value(4),
      {
        kind: 'error',
        reason: 'its lambda failed: no rate',
      },
    ])

    ;(target?.querySelector('button') as HTMLButtonElement).focus()
    await vi.waitFor(() => expect(document.querySelector('.ui-tooltip__content')).not.toBeNull())

    expect(target?.querySelector('.value')?.textContent).toBe('error')
    expect(document.querySelector('.ui-tooltip__content .entry.error')?.textContent).toContain(
      'error: its lambda failed: no rate',
    )
  })
})
