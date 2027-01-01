// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import ZoomControl from './ZoomControl.svelte'

// The sidebar's zoom: how far the canvas is zoomed, on a button that puts it back at 100%.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
})

function render(zoom: number, resets: number[] = []) {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(ZoomControl, {
    target,
    props: {
      zoom,
      onreset: () => resets.push(1),
    },
  })
  flushSync()
  return target.querySelector('button') as HTMLButtonElement
}

describe('zoom control', () => {
  it('given the canvas at half size, when shown, then the button says 50%', () => {
    expect(render(0.5).textContent?.trim()).toBe('50%')
  })

  it('given the button, when pressed, then it asks for the reset', () => {
    const resets: number[] = []

    render(1.5, resets).click()

    expect(resets).toEqual([
      1,
    ])
  })
})
