// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RunPanel from './RunPanel.svelte'

// The Run button and its checkbox: Run runs now; with the box ticked, a change runs again 3 seconds
// after the last of changes in quick succession, and never when the last run is up to date.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
  vi.useRealTimers()
})

/** The panel, its props live so a spec can change them as the page would. */
function render(initial: { upToDate: boolean; input: string }) {
  const props = $state({
    running: false,
    upToDate: initial.upToDate,
    stale: false,
    status: 'Ran in 3 ms.',
    input: initial.input,
    onrun: vi.fn(),
  })
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(RunPanel, {
    target,
    props,
  })
  flushSync()
  return props
}

function tickAutoRun() {
  ;(target?.querySelector('input[type="checkbox"]') as HTMLInputElement).click()
  flushSync()
}

describe('run panel', () => {
  it('given the panel, when Run is pressed, then it runs at once', () => {
    const props = render({
      upToDate: true,
      input: 'v1',
    })

    ;(target?.querySelector('button') as HTMLButtonElement).click()

    expect(props.onrun).toHaveBeenCalledTimes(1)
  })

  it('given auto run on, when two changes come within 3 seconds, then it runs once, 3 seconds after the last', () => {
    const props = render({
      upToDate: true,
      input: 'v1',
    })
    tickAutoRun()

    props.upToDate = false
    props.input = 'v2'
    flushSync()
    vi.advanceTimersByTime(2000)
    props.input = 'v3'
    flushSync()
    vi.advanceTimersByTime(2999)
    expect(props.onrun).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)

    expect(props.onrun).toHaveBeenCalledTimes(1)
  })

  it('given auto run off, when the definition changes, then nothing runs', () => {
    const props = render({
      upToDate: true,
      input: 'v1',
    })

    props.upToDate = false
    props.input = 'v2'
    flushSync()
    vi.advanceTimersByTime(10_000)

    expect(props.onrun).not.toHaveBeenCalled()
  })

  it('given auto run on and the last run up to date, when time passes, then nothing runs', () => {
    const props = render({
      upToDate: true,
      input: 'v1',
    })
    tickAutoRun()

    vi.advanceTimersByTime(10_000)

    expect(props.onrun).not.toHaveBeenCalled()
  })
})
