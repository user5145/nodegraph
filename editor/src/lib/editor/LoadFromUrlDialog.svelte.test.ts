// @vitest-environment jsdom
import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import LoadFromUrlDialog from './LoadFromUrlDialog.svelte'

// The popup asking for the URL to load from: OK waits for a URL, a failure is said in it, Cancel closes it.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
})

async function render(props: { url?: string; problem?: string; loads?: number[] }) {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(LoadFromUrlDialog, {
    target,
    props: {
      open: true,
      url: props.url ?? '',
      problem: props.problem ?? '',
      busy: false,
      onload: () => props.loads?.push(1),
    },
  })
  flushSync()
  // bits-ui puts the popup in place a tick or two after opening.
  await tick()
  await tick()
}

// The popup renders at the end of the page, outside the target.
const popup = () => document.querySelector('[role="dialog"]') as HTMLElement | null
const button = (label: string) =>
  [
    ...(popup()?.querySelectorAll('button') ?? []),
  ].find((found) => found.textContent?.trim() === label) as HTMLButtonElement

describe('load from URL popup', () => {
  it('given no URL typed, when shown, then OK waits for one', async () => {
    await render({})

    expect(button('OK').disabled).toBe(true)
  })

  it('given a URL, when OK is pressed, then it asks for the load', async () => {
    const loads: number[] = []
    await render({
      url: 'https://example.com/savings.json',
      loads,
    })

    button('OK').click()
    flushSync()

    expect(loads).toEqual([
      1,
    ])
  })

  it('given the last load failed, when shown, then the popup says why and marks the field', async () => {
    await render({
      url: 'ftp://example.com',
      problem: 'Enter an http or https URL.',
    })

    expect(popup()?.querySelector('[role="alert"]')?.textContent).toBe(
      'Enter an http or https URL.',
    )
    expect(popup()?.querySelector('input')?.getAttribute('aria-invalid')).toBe('true')
  })

  it('given the popup, when Cancel is pressed, then it closes', async () => {
    await render({})

    button('Cancel').click()
    flushSync()
    await tick()
    await tick()

    // bits-ui takes the popup off the page once its closing animation ends, which jsdom never runs.
    expect(popup()?.getAttribute('data-state')).toBe('closed')
  })
})
